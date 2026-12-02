const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'https://34.255.6.62.sslip.io';
const REQUEST_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// The backend returns file fields (profile_photo_url, document_url) as paths
// relative to its own host ("/storage/..."), not full URLs — resolving those
// directly against the page's own origin 404s. Prefix with API_BASE_URL.
function toAbsoluteUrl<T extends string | null | undefined>(path: T): T {
  if (!path || /^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}` as T;
}

function redactBody(raw: RequestInit['body']) {
  if (typeof raw !== 'string') return raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const redacted = { ...parsed };
      for (const key of ['password', 'account_number']) {
        if (key in redacted) redacted[key] = '[redacted]';
      }
      return redacted;
    }
    return parsed;
  } catch {
    return raw;
  }
}

// The backend's `detail` text is sometimes an internal/provider-facing
// message (e.g. "SMS delivery failed via provider.") never meant for an end
// user to read verbatim. Recognize known-technical phrasing and swap in a
// friendly equivalent instead of trusting every backend string as presentable.
function toFriendlyMessage(raw: string): string {
  if (/\bsms\b/i.test(raw) || /\botp\b.*\bprovider\b/i.test(raw)) {
    return "We couldn't send your verification code. Please try again in a moment.";
  }
  return raw;
}

function extractErrorMessage(body: any): string {
  if (!body) return 'Something went wrong. Please try again.';
  if (typeof body.detail === 'string') return toFriendlyMessage(body.detail);
  if (Array.isArray(body.detail)) {
    return body.detail.map((e: any) => e?.msg ?? JSON.stringify(e)).join(' ');
  }
  return 'Something went wrong. Please try again.';
}

// Lets AuthContext plug itself into the stateless API layer without api.ts
// importing React/context directly: a 401 on an authenticated call first
// tries a silent token refresh-and-retry (so an expired access token with a
// still-valid refresh token never surfaces to the user at all); only when
// that also fails does it log the user out and surface a clear message,
// instead of the raw "token is invalid or has expired" backend text.
interface AuthHooks {
  getRefreshToken: () => string | null;
  onRefreshed: (tokens: TokenResponse) => void;
  onSessionExpired: () => void;
}
let authHooks: AuthHooks | null = null;

export function registerAuthHooks(hooks: AuthHooks) {
  authHooks = hooks;
}

async function request<T>(path: string, options: RequestInit = {}, token?: string, isRetry = false): Promise<T> {
  const method = options.method ?? 'GET';
  const url = `${API_BASE_URL}${path}`;
  const requestId = Math.random().toString(36).slice(2, 10);
  const startedAt = Date.now();

  console.log(`[UrgentHelp API] → ${requestId} ${method} ${path}`, redactBody(options.body));

  const controller = new AbortController();
  let externallyAborted = false;
  const abortFromCaller = () => {
    externallyAborted = true;
    controller.abort();
  };
  if (options.signal) {
    if (options.signal.aborted) {
      abortFromCaller();
    } else {
      options.signal.addEventListener('abort', abortFromCaller, { once: true });
    }
  }
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        // Let the browser set the multipart boundary for FormData bodies.
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        // Skips the ngrok free-tier interstitial warning page when API_BASE_URL is an ngrok tunnel;
        // harmless no-op against any other host.
        'ngrok-skip-browser-warning': 'true',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (err) {
    if (externallyAborted) throw err;
    const durationMs = Date.now() - startedAt;
    if (err instanceof DOMException && err.name === 'AbortError') {
      console.error(`[UrgentHelp API] ✗ ${requestId} ${method} ${path} timed out after ${durationMs}ms`);
      throw new ApiError(0, 'TIMEOUT', 'The request took too long. Please try again.');
    }
    console.error(`[UrgentHelp API] ✗ ${requestId} ${method} ${path} network error after ${durationMs}ms`, err);
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
  }

  const durationMs = Date.now() - startedAt;

  if (res.status === 204) {
    console.log(`[UrgentHelp API] ← ${requestId} ${method} ${path} 204 No Content (${durationMs}ms)`);
    return undefined as T;
  }

  const body = await res.json().catch(() => null);

  if (!res.ok) {
    console.error(`[UrgentHelp API] ✗ ${requestId} ${method} ${path} ${res.status} (${durationMs}ms)`, body);

    // An expired/invalid access token on an authenticated call — try a
    // silent refresh-and-retry once before giving up, so a still-valid
    // refresh token never surfaces an error to the user at all.
    if (res.status === 401 && token && !isRetry && authHooks) {
      const refreshToken = authHooks.getRefreshToken();
      if (refreshToken) {
        try {
          const refreshed = await request<TokenResponse>(
            '/api/v1/auth/refresh',
            { method: 'POST', body: JSON.stringify({ refresh_token: refreshToken }) }
          );
          authHooks.onRefreshed(refreshed);
          return request<T>(path, options, refreshed.access_token, true);
        } catch {
          // Refresh token is also invalid/expired — fall through to session-expired below.
        }
      }
      authHooks.onSessionExpired();
      throw new ApiError(res.status, 'SESSION_EXPIRED', 'Your session has expired. Please log in again.');
    }

    throw new ApiError(res.status, body?.code ?? 'UNKNOWN_ERROR', extractErrorMessage(body));
  }

  console.log(`[UrgentHelp API] ← ${requestId} ${method} ${path} ${res.status} (${durationMs}ms)`, body);
  return body as T;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type?: string;
}

export interface RegisterRequest {
  phone: string;
  email?: string | null;
  full_name: string;
  role: 'customer' | 'helper';
  password: string;
}

export interface RegisterResponse {
  id: string;
  phone: string;
  full_name: string;
  role: 'customer' | 'helper' | 'admin';
  email?: string | null;
  is_phone_verified?: boolean;
  message?: string;
}

export interface VerifyEmailResponse {
  message?: string;
  email: string;
  verified_at: string;
}

export interface EmailVerificationResponse {
  message?: string;
  email: string;
}

export function toApiPhone(localDigits: string) {
  const digits = localDigits.replace(/^0+/, '');
  return `234${digits}`;
}

export function maskPhone(localDigits: string) {
  if (localDigits.length <= 4) return localDigits;
  const start = localDigits.slice(0, 2);
  const end = localDigits.slice(-2);
  return `${start}${'*'.repeat(localDigits.length - 4)}${end}`;
}

export function generatePassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/[+/=]/g, '').slice(0, 20) + 'aA1!';
}

export interface PhoneCheckResponse {
  phone: string;
  is_registered: boolean;
}

export function checkPhone(phone: string) {
  return request<PhoneCheckResponse>('/api/v1/auth/phone/check', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

export function sendOtp(phone: string) {
  return request<void>('/api/v1/auth/otp/send', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

export function verifyOtp(phone: string, otp: string) {
  return request<TokenResponse>('/api/v1/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify({ phone, otp }),
  });
}

export function refreshAccessToken(refresh_token: string) {
  return request<TokenResponse>('/api/v1/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refresh_token }),
  });
}

export function logout(refresh_token: string) {
  return request<void>('/api/v1/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refresh_token }),
  });
}

export function register(payload: RegisterRequest) {
  return request<RegisterResponse>('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function login(phone: string, password: string) {
  return request<TokenResponse>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password }),
  });
}

export interface ForgotPasswordResponse {
  message: string;
}

export function forgotPassword(identifier: { email: string }) {
  return request<ForgotPasswordResponse>('/api/v1/auth/password/forgot', {
    method: 'POST',
    body: JSON.stringify(identifier),
  });
}

export interface ResetPasswordResponse {
  message: string;
}

export function resetPassword(token: string, new_password: string) {
  return request<ResetPasswordResponse>('/api/v1/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify({ token, new_password }),
  });
}

export function requestEmailVerification(email: string, accessToken: string) {
  return request<EmailVerificationResponse>(
    '/api/v1/users/me/email',
    { method: 'POST', body: JSON.stringify({ email }) },
    accessToken
  );
}

export function verifyEmailOtp(otp: string, accessToken: string) {
  return request<VerifyEmailResponse>(
    '/api/v1/users/me/email/verify',
    { method: 'POST', body: JSON.stringify({ otp }) },
    accessToken
  );
}

export type UserRole = 'customer' | 'helper' | 'admin';

export interface UserProfile {
  id: string;
  phone: string;
  email: string | null;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_id_verified: boolean;
  is_phone_verified: boolean;
  email_verified_at: string | null;
  phone_verified_at: string | null;
  trust_score: number;
  address: string | null;
  address_type?: HelperAddressType | null;
  latitude: number | null;
  longitude: number | null;
  profile_photo_url: string | null;
}

export interface UpdateProfilePayload {
  full_name?: string | null;
  address?: string | null;
  address_type?: HelperAddressType | null;
  latitude?: number | null;
  longitude?: number | null;
}

export type IdentityDocumentType = 'nin' | 'drivers_license' | 'voters_card' | 'international_passport';

export interface IdentityVerification {
  id: string;
  user_id: string;
  document_type: IdentityDocumentType;
  status: 'pending' | 'approved' | 'rejected';
  document_url: string;
  created_at: string;
}

function normalizeUserProfile(profile: UserProfile): UserProfile {
  return { ...profile, profile_photo_url: toAbsoluteUrl(profile.profile_photo_url) };
}

export function getMe(accessToken: string) {
  return request<UserProfile>('/api/v1/users/me', {}, accessToken).then(normalizeUserProfile);
}

export function updateProfile(payload: UpdateProfilePayload, accessToken: string) {
  return request<UserProfile>(
    '/api/v1/users/me',
    { method: 'PUT', body: JSON.stringify(payload) },
    accessToken
  ).then(normalizeUserProfile);
}

export function uploadProfilePhoto(file: File, accessToken: string) {
  const form = new FormData();
  form.append('file', file);
  return request<UserProfile>(
    '/api/v1/users/me/photo',
    { method: 'POST', body: form },
    accessToken
  ).then(normalizeUserProfile);
}

export function submitIdentityVerification(
  documentType: IdentityDocumentType,
  file: File,
  accessToken: string
) {
  const form = new FormData();
  form.append('document_type', documentType);
  form.append('file', file);
  return request<IdentityVerification>(
    '/api/v1/users/verify-identity',
    { method: 'POST', body: form },
    accessToken
  ).then((v) => ({ ...v, document_url: toAbsoluteUrl(v.document_url) }));
}

// API phones are stored in E.164-ish form (234XXXXXXXXXX); the UI works with
// local digits without a leading zero, matching toApiPhone's input.
export function fromApiPhone(apiPhone: string) {
  return apiPhone.replace(/^\+?234/, '').replace(/^0+/, '');
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  base_price_ngn: number;
  is_active: boolean;
}

export function getCategories() {
  return request<Category[]>('/api/v1/categories');
}

export type HelperAddressType = 'home' | 'work' | 'other';

export interface DaySchedule {
  start: string;
  end: string;
}

export type AvailabilitySchedule = Partial<Record<'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun', DaySchedule>>;

export interface HelperCategorySummary {
  id: string;
  name: string;
  slug: string;
  base_price_ngn: number;
}

export interface HelperProfile {
  id: string;
  user_id: string;
  full_name: string;
  profile_photo_url: string | null;
  is_id_verified: boolean;
  trust_score: number;
  address: string | null;
  address_type: HelperAddressType | null;
  latitude: number | null;
  longitude: number | null;
  nearest_landmark: string | null;
  bio: string | null;
  service_radius_km: number;
  is_available: boolean;
  availability_schedule: AvailabilitySchedule | null;
  certifications: string[];
  avg_rating: number;
  completed_jobs_count: number;
  categories: HelperCategorySummary[];
}

export interface UpdateHelperProfilePayload {
  nearest_landmark?: string | null;
  address_type?: HelperAddressType | null;
  bio?: string | null;
  service_radius_km?: number | null;
  is_available?: boolean | null;
  availability_schedule?: AvailabilitySchedule | null;
  certifications?: string[] | null;
  category_ids?: string[] | null;
}

function normalizeHelperProfile(profile: HelperProfile): HelperProfile {
  return { ...profile, profile_photo_url: toAbsoluteUrl(profile.profile_photo_url) };
}

export function getHelperMe(accessToken: string) {
  return request<HelperProfile>('/api/v1/helpers/me', {}, accessToken).then(normalizeHelperProfile);
}

export function updateHelperMe(payload: UpdateHelperProfilePayload, accessToken: string) {
  return request<HelperProfile>(
    '/api/v1/helpers/me',
    { method: 'PUT', body: JSON.stringify(payload) },
    accessToken
  ).then(normalizeHelperProfile);
}

export interface SupportedBank {
  name: string;
  code: string;
  slug: string;
}

export interface HelperBankAccount {
  is_verified: boolean;
  bank_code: string | null;
  bank_name: string | null;
  account_number_last4: string | null;
  account_name: string | null;
}

export interface SetHelperBankAccountRequest {
  bank_code: string;
  bank_name: string;
  account_number: string;
}

export function getSupportedBanks(accessToken: string) {
  return request<SupportedBank[]>('/api/v1/payments/banks', {}, accessToken);
}

export function getHelperBankAccount(accessToken: string) {
  return request<HelperBankAccount>('/api/v1/helpers/me/bank-account', {}, accessToken);
}

export function setHelperBankAccount(payload: SetHelperBankAccountRequest, accessToken: string) {
  return request<HelperBankAccount>(
    '/api/v1/helpers/me/bank-account',
    { method: 'PUT', body: JSON.stringify(payload) },
    accessToken
  );
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface InitiatePaymentRequest {
  booking_id: string;
}

export interface InitiatePaymentResponse {
  payment_id: string;
  booking_id: string;
  reference: string;
  provider: 'paystack' | 'flutterwave';
  currency: string;
  status: PaymentStatus;
  authorization_url: string;
  amount_kobo: number;
  customer_fee_kobo: number;
  total_charged_kobo: number;
  amount_ngn: number;
  customer_fee_ngn: number;
  total_charged_ngn: number;
}

export interface PaymentDetailResponse {
  id: string;
  booking_id: string;
  customer_id: string;
  reference: string;
  provider: 'paystack' | 'flutterwave';
  currency: string;
  status: PaymentStatus;
  amount_kobo: number;
  customer_fee_kobo: number;
  total_charged_kobo: number;
  platform_commission_kobo: number;
  helper_payout_kobo: number;
  authorization_url: string | null;
  gateway_reference: string | null;
  paid_at: string | null;
  refunded_at: string | null;
  created_at: string;
  updated_at: string;
}

export type PayoutStatus = 'pending' | 'processing' | 'success' | 'failed';

export interface PayoutResponse {
  id: string;
  payment_id: string;
  booking_id: string;
  helper_id: string;
  amount_kobo: number;
  amount_ngn: number;
  transfer_reference: string;
  transfer_code: string | null;
  status: PayoutStatus;
  failure_reason: string | null;
  settled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingPaymentSummaryResponse {
  payment: PaymentDetailResponse;
  payout: PayoutResponse | null;
}

export interface PaginatedPayoutsResponse {
  items: PayoutResponse[];
  total: number;
  page: number;
  page_size: number;
}

export function initiatePayment(bookingId: string, accessToken: string) {
  return request<InitiatePaymentResponse>(
    '/api/v1/payments/initiate',
    { method: 'POST', body: JSON.stringify({ booking_id: bookingId } satisfies InitiatePaymentRequest) },
    accessToken
  );
}

export function getBookingPaymentSummary(bookingId: string, accessToken: string) {
  return request<BookingPaymentSummaryResponse>(
    `/api/v1/payments/bookings/${encodeURIComponent(bookingId)}`,
    {},
    accessToken
  );
}

export function getPayouts(page: number, pageSize: number, accessToken: string) {
  return request<PaginatedPayoutsResponse>(
    `/api/v1/payments/payouts?page=${page}&page_size=${pageSize}`,
    {},
    accessToken
  );
}

// --- Bookings (helper side only for now — customer-side create/match/select
// comes in a later pass) ---

export type BookingStatus =
  | 'requested'
  | 'matched'
  | 'accepted'
  | 'en_route'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'disputed';

export type BookingOfferStatus = 'pending' | 'accepted' | 'declined' | 'superseded' | 'expired';

export interface BookingOfferSummary {
  id: string;
  helper_id: string;
  match_score: number;
  rank: number;
  status: BookingOfferStatus;
  responded_at: string | null;
}

export interface BookingResponse {
  id: string;
  customer_id: string;
  helper_id: string | null;
  category_id: string;
  category_name: string | null;
  category_slug: string | null;
  status: BookingStatus;
  urgency: 'standard' | 'urgent';
  duration_hours: number;
  matching_mode: 'auto' | 'manual';
  address: string;
  latitude: number;
  longitude: number;
  notes: string | null;
  // Per backend dev's spec — not deployed to the live server yet (confirmed
  // against its OpenAPI schema on 2026-11-26: BookingResponse doesn't return
  // this field today). Optional + response-side-only so reading it is a
  // no-op until the backend ships it, and never sent back out on a request.
  scheduled_at?: string | null;
  min_price: number | null;
  recommended_price: number | null;
  max_price: number | null;
  agreed_price: number | null;
  cancellation_reason: string | null;
  cancelled_by: string | null;
  offers: BookingOfferSummary[];
  created_at: string;
  updated_at: string;
}

export interface PaginatedBookingsResponse {
  items: BookingResponse[];
  total: number;
  page: number;
  page_size: number;
}

export interface GetBookingsParams {
  status?: BookingStatus | null;
  page?: number;
  page_size?: number;
}

function bookingsQuery(params: GetBookingsParams) {
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.page) q.set('page', String(params.page));
  if (params.page_size) q.set('page_size', String(params.page_size));
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export function getHelperBookings(params: GetBookingsParams, accessToken: string) {
  return request<PaginatedBookingsResponse>(
    `/api/v1/helpers/me/bookings${bookingsQuery(params)}`,
    {},
    accessToken
  );
}

export function getBooking(bookingId: string, accessToken: string, signal?: AbortSignal) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}`,
    signal ? { signal } : {},
    accessToken
  );
}

export function acceptBooking(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}/accept`, { method: 'POST' }, accessToken);
}

export function declineBooking(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}/decline`, { method: 'POST' }, accessToken);
}

export function markBookingEnRoute(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}/en-route`, { method: 'POST' }, accessToken);
}

export function startBooking(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}/start`, { method: 'POST' }, accessToken);
}

export function completeBooking(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}/complete`, { method: 'POST' }, accessToken);
}

// --- Bookings (customer side) ---

export interface PriceRange {
  minimum: number;
  recommended: number;
  maximum: number;
  currency: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface CreateBookingRequest {
  category_id: string;
  address: string;
  latitude: number;
  longitude: number;
  urgency?: 'standard' | 'urgent';
  duration_hours?: number;
  matching_mode?: 'auto' | 'manual';
  notes?: string | null;
  // Timezone-aware ISO-8601 (e.g. "2026-11-28T09:00:00+01:00") — omit/null
  // for "as soon as possible". See src/lib/booking.ts toScheduledAt(). Live
  // on the backend as of 2026-11-26 (confirmed against its OpenAPI schema).
  scheduled_at?: string | null;
}

export interface CreateBookingResponse extends BookingResponse {
  price_range: PriceRange;
}

export interface RescheduleBookingRequest {
  scheduled_at: string;
}

export interface MatchCandidateSchema {
  helper_id: string;
  full_name: string;
  profile_photo_url: string | null;
  is_id_verified: boolean;
  avg_rating: number;
  trust_score: number;
  completed_jobs_count: number;
  nearest_landmark: string | null;
  distance_km: number;
  match_score: number;
  is_busy: boolean;
}

export interface MatchBookingResponse {
  booking_id: string;
  status: BookingStatus;
  matching_mode: 'auto' | 'manual';
  notified_count: number;
  candidates: MatchCandidateSchema[];
  offers: BookingOfferSummary[];
}

function normalizeMatchCandidate(c: MatchCandidateSchema): MatchCandidateSchema {
  return { ...c, profile_photo_url: toAbsoluteUrl(c.profile_photo_url) };
}

export function createBooking(payload: CreateBookingRequest, accessToken: string) {
  return request<CreateBookingResponse>(
    '/api/v1/bookings',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken
  );
}

export function getCustomerBookings(params: GetBookingsParams, accessToken: string) {
  return request<PaginatedBookingsResponse>(`/api/v1/bookings${bookingsQuery(params)}`, {}, accessToken);
}

export function matchBooking(bookingId: string, accessToken: string, includeBusy = false) {
  return request<MatchBookingResponse>(
    `/api/v1/bookings/${bookingId}/match?include_busy=${includeBusy}`,
    { method: 'POST' },
    accessToken
  ).then((res) => ({ ...res, candidates: res.candidates.map(normalizeMatchCandidate) }));
}

export function selectHelper(bookingId: string, helperId: string, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/select-helper`,
    { method: 'POST', body: JSON.stringify({ helper_id: helperId }) },
    accessToken
  );
}

export function cancelBooking(bookingId: string, reason: string | null, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/cancel`,
    { method: 'POST', body: JSON.stringify(reason ? { reason } : {}) },
    accessToken
  );
}

// Allowed only while a booking is requested, matched, or accepted. Resets it
// back to requested with helper_id/offers cleared and price recalculated, so
// the caller needs to route back into helper matching afterward.
export function rescheduleBooking(bookingId: string, scheduledAt: string, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/reschedule`,
    { method: 'PATCH', body: JSON.stringify({ scheduled_at: scheduledAt } satisfies RescheduleBookingRequest) },
    accessToken
  );
}
