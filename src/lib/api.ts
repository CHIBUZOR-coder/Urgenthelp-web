// Falls back to the shared live backend when VITE_API_BASE_URL isn't set
// (e.g. a local `npm run dev` with no .env.local).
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

// The backend's `code` identifies the error precisely — far more reliable
// than pattern-matching its `detail` text, which ranges from genuinely
// user-readable ("Please wait 51 seconds...") to raw internal/state-machine
// language never meant for an end user ("Cannot transition booking from
// 'accepted' to 'in_progress'."). Known codes get a human rewrite; anything
// not listed here falls through to the detail-text heuristic below, which
// already handles most backend strings reasonably as-is.
const FRIENDLY_MESSAGE_BY_CODE: Record<string, string> = {
  BOOKING_INVALID_STATE_TRANSITION: 'This job has already moved to a different stage. Try refreshing the screen.',
  HELPER_BUSY: "You're already working on another job. Finish or cancel it before starting a new one.",
  BOOKING_NO_HELPERS_AVAILABLE: 'No helpers are available nearby for this service right now. Please try again shortly.',
  PAYMENT_REQUIRED: 'Payment must be completed before this job can continue.',
  HELPER_PAYOUT_ACCOUNT_REQUIRED: 'Add and verify a payout account before accepting jobs.',
};

// The backend's `detail` text is sometimes an internal/provider-facing
// message (e.g. "SMS delivery failed via provider.") never meant for an end
// user to read verbatim. Recognize known-technical phrasing and swap in a
// friendly equivalent instead of trusting every backend string as presentable.
function toFriendlyMessage(raw: string): string {
  if (/\bsms\b/i.test(raw) || /\botp\b.*\bprovider\b/i.test(raw)) {
    return "We couldn't send your verification code. Please try again in a moment.";
  }
  // Raw Pydantic validation wording (e.g. "Value error, nearest_landmark
  // cannot be explicitly set to null", "field required") — a schema-level
  // detail, not something a user can act on. Should ideally never reach
  // here at all (fix the request that triggered it), but this is the
  // backstop so a future one doesn't leak verbatim to a screen.
  if (/^value error[,:]/i.test(raw) || /^(field required|none is not an allowed value)/i.test(raw)) {
    return "Something about this didn't save correctly. Please try again.";
  }
  return raw;
}

function extractErrorMessage(body: any): string {
  if (!body) return 'Something went wrong. Please try again.';
  if (typeof body.code === 'string' && FRIENDLY_MESSAGE_BY_CODE[body.code]) {
    return FRIENDLY_MESSAGE_BY_CODE[body.code];
  }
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
  has_helper_profile?: boolean;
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

// --- Helper verification tiers ---
//
// A separate, newer pipeline from submitIdentityVerification above: Tier 1
// (NIN + live selfie) is reviewed automatically by an external KYC provider,
// not an admin, and is what actually gates helpers/me/bank-account's
// KYC_IDENTITY_REQUIRED — confirmed live 2026-12-31 (a fresh helper's Tier 1
// submission was approved instantly and immediately unblocked bank-account
// linking, while submitIdentityVerification's admin-reviewed doc sat at
// "pending" with the bank-account call still blocked). Tiers 2/3 (home
// check-in / utility bill / CAC) aren't wired yet — out of scope for now.

export interface LatestVerificationSummary {
  id: string;
  target_tier: number;
  status: 'pending' | 'approved' | 'rejected';
  verified_legal_name: string | null;
  verified_state: string | null;
  liveness_score: number | null;
  rejection_reason: string | null;
  consent_accepted_at: string | null;
  consent_version: string | null;
  created_at: string;
}

export interface VerificationStatusResponse {
  verification_tier: number;
  effective_tier: number;
  is_id_verified: boolean;
  bank_account_linked: boolean;
  consent_version: string;
  consent_copy: string;
  latest_verification: LatestVerificationSummary | null;
}

export function getVerificationStatus(accessToken: string) {
  return request<VerificationStatusResponse>('/api/v1/verification/status', {}, accessToken);
}

export interface Tier1VerificationResult {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  target_tier: number;
  verification_tier: number;
  verified_legal_name: string | null;
  liveness_score: number | null;
  created_at: string;
}

// selfieImageDataUrl is whatever a <input type=file capture> / FileReader
// produces, data: prefix and all — stripped here rather than left to callers,
// since the schema describes a plain base64 string, not a data URL.
//
// This does NOT dodge a real backend bug, confirmed live 2026-12-31 against
// 3 separate fresh accounts (prefix stripped or not, made no difference):
// every real Tier 1 submission 502s with STORAGE_OPERATION_FAILED/"Invalid
// storage object key" — but the verification is actually approved anyway
// (a same-NIN resubmit comes back 409 VERIFICATION_ALREADY_REVIEWED). Worse,
// GET /verification/status then also 502s the same way for that user from
// then on. The screen using this (HelperIdentityTier1.tsx) retries once on
// this specific error and treats a resulting ALREADY_REVIEWED as success,
// since that's the only way to tell success from failure right now. Flag
// this to the backend dev — it's not something the frontend can fully fix.
export function submitTier1Verification(
  nin: string,
  selfieImageDataUrl: string,
  accessToken: string
) {
  const rawBase64 = selfieImageDataUrl.includes(',')
    ? selfieImageDataUrl.slice(selfieImageDataUrl.indexOf(',') + 1)
    : selfieImageDataUrl;
  return request<Tier1VerificationResult>(
    '/api/v1/verification/tier1',
    {
      method: 'POST',
      body: JSON.stringify({ nin, selfie_image: rawBase64, consent_accepted: true }),
    },
    accessToken
  );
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

// Activates helper capability on the caller's existing (customer) account —
// live as of 2026-12-13, confirmed against its OpenAPI schema and tested
// live. Returns a fresh (mostly empty) HelperProfile the same account can
// then fill in via updateHelperMe, same as a brand-new helper signup would.
export function becomeHelper(accessToken: string) {
  return request<HelperProfile>('/api/v1/helpers/become', { method: 'POST' }, accessToken).then(normalizeHelperProfile);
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
  // Paystack's own checkout-session handle — lets the embedded Popup resume
  // the same transaction instead of redirecting to a hosted page. Null for
  // other providers or the mock checkout URL used before OSRM/Paystack keys
  // are configured.
  access_code?: string | null;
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

export interface EarningsPeriodBreakdown {
  settled_kobo: number;
  settled_ngn: number;
  pending_kobo: number;
  pending_ngn: number;
  jobs_count: number;
}

export interface HelperEarningsResponse {
  currency: string;
  timezone: string;
  today: EarningsPeriodBreakdown;
  this_week: EarningsPeriodBreakdown;
  this_month: EarningsPeriodBreakdown;
  all_time: EarningsPeriodBreakdown;
  awaiting_confirmation_kobo: number;
  awaiting_confirmation_ngn: number;
  awaiting_confirmation_count: number;
}

export function getHelperEarnings(accessToken: string) {
  return request<HelperEarningsResponse>('/api/v1/helpers/me/earnings', {}, accessToken);
}

export interface HelperStatsResponse {
  avg_rating: number;
  reviews_count: number;
  completed_jobs_count: number;
  trust_score: number;
  on_time_rate: number | null;
  on_time_jobs_sample: number;
  is_available: boolean;
  is_id_verified: boolean;
}

export function getHelperStats(accessToken: string) {
  return request<HelperStatsResponse>('/api/v1/helpers/me/stats', {}, accessToken);
}

// --- Bookings (helper side only for now — customer-side create/match/select
// comes in a later pass) ---

export type BookingStatus =
  | 'requested'
  | 'matched'
  | 'accepted'
  | 'en_route'
  | 'in_progress'
  // Live on the backend as of 2026-12-22 (confirmed against its live OpenAPI
  // schema — /complete no longer exists at all). The old single-step
  // in_progress -> completed transition is gone: a helper now marks a job
  // done (in_progress -> awaiting_confirmation) and the customer separately
  // confirms (-> completed), which is what actually releases escrow.
  | 'awaiting_confirmation'
  | 'completed'
  | 'cancelled'
  | 'disputed';

// Live on the backend as of 2026-12-13 — confirmed against its OpenAPI
// schema and tested live (see counterOffer() above).
export type BookingOfferStatus = 'pending' | 'countered' | 'accepted' | 'declined' | 'superseded' | 'expired';

export type DisputeStatus = 'open' | 'resolved_completed' | 'resolved_cancelled';

export interface BookingDisputeResponse {
  id: string;
  booking_id: string;
  opened_by: string;
  reason: string;
  details: string;
  evidence_photo_urls: string[];
  status: DisputeStatus;
  resolved_by: string | null;
  resolution_notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingOfferSummary {
  id: string;
  helper_id: string;
  match_score: number;
  rank: number;
  status: BookingOfferStatus;
  proposed_price: number | null;
  responded_at: string | null;
}

export interface BookingResponse {
  id: string;
  customer_id: string;
  helper_id: string | null;
  // The Tier 1 KYC-verified selfie, if the helper has one — a trusted
  // reference photo for the customer to compare against whoever shows up
  // (see rejectFaceMismatch below), distinct from the helper's regular
  // (self-uploaded, unverified) profile photo.
  helper_verified_avatar_url: string | null;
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
  warranty_included: boolean;
  warranty_expires_at: string | null;
  warranty_callback_status: 'open' | 'resolved' | 'defaulted' | null;
  warranty_callback_reason: string | null;
  warranty_callback_due_at: string | null;
  warranty_callback_resolved_at: string | null;
  // Per backend dev's spec — not deployed to the live server yet (confirmed
  // against its OpenAPI schema on 2026-11-26: BookingResponse doesn't return
  // this field today). Optional + response-side-only so reading it is a
  // no-op until the backend ships it, and never sent back out on a request.
  scheduled_at?: string | null;
  min_price: number | null;
  recommended_price: number | null;
  max_price: number | null;
  customer_offer_price: number | null;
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

// Live on the backend as of 2026-12-13 (confirmed against its OpenAPI schema
// and tested end-to-end with a real helper/customer pair — a counter price
// does become the booking's real agreed_price once accepted). A counter is
// capped at ±30% of the recommended price, enforced server-side.
export function counterOffer(bookingId: string, proposedPrice: number, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/counter-offer`,
    { method: 'POST', body: JSON.stringify({ proposed_price: proposedPrice } satisfies CounterOfferRequest) },
    accessToken
  );
}

export interface CounterOfferRequest {
  proposed_price: number;
}

export function acceptCounterOffer(bookingId: string, offerId: string, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/offers/${offerId}/accept`,
    { method: 'POST' },
    accessToken
  );
}

export function declineCounterOffer(bookingId: string, offerId: string, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/offers/${offerId}/decline`,
    { method: 'POST' },
    accessToken
  );
}

// The backend now optionally accepts a GPS coordinate seeded at the
// en_route/in_progress transition (confirmed live 2026-12-23 against a
// fresh OpenAPI pull: both endpoints take an optional
// BookingLocationUpdateRequest body). It's a one-time snapshot, not a
// live feed — there's still no endpoint to push/poll a continuously
// tracked position.
export interface BookingLocationUpdate {
  latitude: number;
  longitude: number;
}

export function markBookingEnRoute(
  bookingId: string,
  accessToken: string,
  location?: BookingLocationUpdate
) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/en-route`,
    { method: 'POST', body: location ? JSON.stringify(location) : undefined },
    accessToken
  );
}

// Live-confirmed 2026-12-22: only valid while status === 'accepted' (not
// 'en_route' — the error message is explicit: "No-show rematch is only
// available while a booking is 'accepted'"). A short grace period applies
// after acceptance before the backend will allow it — calling too early
// 409s with code BOOKING_NO_SHOW_GRACE_ACTIVE, which the caller should
// surface rather than treat as a hard failure. Reopens the booking for
// rematching (back to 'matched') with the customer's escrow payment intact,
// so they don't have to cancel and start a fresh booking/payment.
export function requestNoShowRematch(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}/no-show-rematch`, { method: 'POST' }, accessToken);
}

// Only valid while status === 'en_route' (backend transitions en_route ->
// cancelled). For when whoever shows up at the door doesn't match the
// helper's Tier 1 KYC-verified avatar — unlike a normal cancellation, this
// is a 100% refund with zero cancellation fee, since it's a safety rejection
// rather than a change of mind.
export function rejectFaceMismatch(bookingId: string, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/reject-face-mismatch`,
    { method: 'POST' },
    accessToken
  );
}

export function startBooking(
  bookingId: string,
  accessToken: string,
  location?: BookingLocationUpdate
) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/start`,
    { method: 'POST', body: location ? JSON.stringify(location) : undefined },
    accessToken
  );
}

// Replaces the old completeBooking()/`/complete` call, which the live
// backend no longer exposes at all (confirmed 2026-12-22 against a fresh
// pull of its OpenAPI spec). The job lifecycle is now two-step: the helper
// marks it done (in_progress -> awaiting_confirmation, frees them for new
// jobs), then the customer separately confirms via confirmBookingCompletion
// below, which is what actually releases the escrowed payment.
export function markBookingDone(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}/mark-done`, { method: 'POST' }, accessToken);
}

export function confirmBookingCompletion(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}/confirm`, { method: 'POST' }, accessToken);
}

export function openBookingDispute(
  bookingId: string,
  payload: { reason: string; details: string },
  accessToken: string
) {
  return request<BookingDisputeResponse>(
    `/api/v1/bookings/${bookingId}/dispute`,
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken
  );
}

export function uploadBookingDisputeEvidence(bookingId: string, file: File, accessToken: string) {
  const form = new FormData();
  form.append('file', file);
  return request<BookingDisputeResponse>(
    `/api/v1/bookings/${bookingId}/dispute/evidence`,
    { method: 'POST', body: form },
    accessToken
  );
}

export function getBookingDispute(bookingId: string, accessToken: string) {
  return request<BookingDisputeResponse>(`/api/v1/bookings/${bookingId}/dispute`, {}, accessToken);
}

// Tier 3 2-day service warranty: a customer can request a callback on a
// completed job within warranty_expires_at. Sets warranty_callback_status
// to 'open' on the booking and (per the backend) holds the helper's next
// payout until it's resolved one way or the other.
export function openWarrantyCallback(bookingId: string, reason: string, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/warranty-callback`,
    { method: 'POST', body: JSON.stringify({ reason }) },
    accessToken
  );
}

// Marks an open/defaulted callback resolved and unlocks the helper's held
// payout if clear. Callable by the customer (issue fixed) or admin.
export function resolveWarrantyCallback(bookingId: string, accessToken: string) {
  return request<BookingResponse>(
    `/api/v1/bookings/${bookingId}/warranty-callback/resolve`,
    { method: 'POST' },
    accessToken
  );
}

// --- Bookings (customer side) ---

export interface PriceRange {
  minimum: number;
  recommended: number;
  maximum: number;
  currency: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface EstimateBookingPriceRequest {
  category_id: string;
  urgency?: 'standard' | 'urgent';
  duration_hours?: number;
  scheduled_at?: string | null;
}

export interface EstimateBookingPriceResponse {
  price_range: PriceRange;
  offer_min: number;
  offer_max: number;
}

// Previews pricing before a booking exists — lets FairPrice.tsx show (and
// let the customer adjust) the real price up front, so createBooking() only
// ever runs once with the final price already attached, instead of creating
// a booking and recreating it again if the price changes.
export function estimateBookingPrice(payload: EstimateBookingPriceRequest, accessToken: string) {
  return request<EstimateBookingPriceResponse>(
    '/api/v1/bookings/estimate',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken
  );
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
  // The customer's own proposed price — must fall within the price_range
  // this same category/duration/urgency combination would otherwise return,
  // or the backend rejects it. Live as of 2026-12-13. Since there's no
  // endpoint to edit a booking's price after creation, adjusting this means
  // creating the booking again with this field set (see FairPrice.tsx) —
  // never a client-side guess at what the range should be.
  customer_offer_price?: number | null;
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

export type CancellationPolicyReason =
  | 'not_en_route'
  | 'helper_cancelled'
  | 'within_grace_window'
  | 'eta_breached'
  | 'en_route_cancellation_fee'
  | 'unpaid';

export interface CancellationPreviewResponse {
  booking_id: string;
  status: BookingStatus;
  cancellable: boolean;
  fee_applies: boolean;
  policy_reason: CancellationPolicyReason;
  agreed_amount_kobo: number;
  agreed_amount_ngn: number;
  refund_kobo: number;
  refund_ngn: number;
  cancellation_fee_kobo: number;
  cancellation_fee_ngn: number;
  helper_compensation_kobo: number;
  helper_compensation_ngn: number;
  platform_fee_kobo: number;
  platform_fee_ngn: number;
  helper_rate: number;
  platform_rate: number;
  grace_ends_at: string | null;
  free_cancel_at: string | null;
  message: string;
}

// Server-authoritative fee/refund breakdown shown before a customer confirms
// a cancellation — supersedes CancelBooking.tsx's old client-side guess at
// which statuses are cancellable (CANCELLABLE_STATUSES), since `cancellable`
// and `message` here already encode the real policy (grace window, ETA
// breach, en-route fee, etc.).
export function getCancelPreview(bookingId: string, accessToken: string) {
  return request<CancellationPreviewResponse>(
    `/api/v1/bookings/${bookingId}/cancel-preview`,
    {},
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

// --- Reviews ---

export interface CreateReviewRequest {
  booking_id: string;
  rating: number;
  comment?: string | null;
}

export interface ReviewResponse {
  id: string;
  booking_id: string;
  reviewer_id: string;
  reviewer_name: string | null;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface PaginatedHelperReviewsResponse {
  helper_id: string;
  avg_rating: number;
  total_reviews: number;
  items: ReviewResponse[];
  page: number;
  page_size: number;
}

// Immutable once created — the backend enforces one review per booking and a
// 14-day window after completion (409 past that point or on a repeat try).
export function submitReview(payload: CreateReviewRequest, accessToken: string) {
  return request<ReviewResponse>(
    '/api/v1/reviews',
    { method: 'POST', body: JSON.stringify(payload) },
    accessToken
  );
}

// Public — no token required, same as getCategories().
export function getHelperReviews(
  helperId: string,
  params: { page?: number; page_size?: number } = {}
) {
  const qs = new URLSearchParams();
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.page_size !== undefined) qs.set('page_size', String(params.page_size));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return request<PaginatedHelperReviewsResponse>(`/api/v1/helpers/${helperId}/reviews${suffix}`);
}

// --- Geo / nearby helpers ---
//
// Nearby-helper matching is pure lat/lng distance server-side (verified
// directly against the live backend) — `address`/`nearest_landmark` are
// display-only labels, never read by the matcher. These functions exist to
// (a) preview a human-readable label for coordinates the user just picked,
// and (b) show a live "N helpers nearby" hint while they pick a location.

export interface ReverseGeocodeResponse {
  latitude: number;
  longitude: number;
  address: string | null;
}

export function reverseGeocode(latitude: number, longitude: number, accessToken: string) {
  return request<ReverseGeocodeResponse>(
    `/api/v1/geo/reverse?latitude=${latitude}&longitude=${longitude}`,
    {},
    accessToken
  );
}

export interface RouteResponse {
  distance_meters: number;
  duration_seconds: number;
  // [longitude, latitude] pairs, in travel order.
  geometry: [number, number][];
  // True when OSRM (real road routing) is unavailable and this is a
  // straight-line Haversine estimate instead. OSRM came online on the
  // live backend as of 2026-12-23 (confirmed live: a real route call now
  // returns a multi-point road-traced polyline with is_fallback: false),
  // so this now only flips true on an actual OSRM outage. Render
  // identically either way — no frontend change was needed.
  is_fallback?: boolean;
}

// --- Live tracking (WebSocket) ---
//
// Confirmed live 2026-12-26: the WS upgrade at /api/v1/ws/tracking/{id}
// used to 404 outright (route didn't exist). It now returns 403 instead —
// a real authorization check (wrong booking/not party to it, or booking
// not yet 'en_route') rather than a missing route — so the backend has
// shipped this. Ported from the feat/paystack-checkout-and-booking-ux
// branch, which had this built out against the same contract already.

export interface TrackingWsTicketResponse {
  ticket: string;
  expires_in_seconds: number;
}

export function issueTrackingWsTicket(accessToken: string, signal?: AbortSignal) {
  return request<TrackingWsTicketResponse>(
    '/api/v1/tracking/ws-ticket',
    { method: 'POST', ...(signal ? { signal } : {}) },
    accessToken
  );
}

export function buildTrackingWsUrl(bookingId: string, ticket: string, baseUrl: string = API_BASE_URL): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  let wsBase: string;
  if (/^https:\/\//i.test(normalizedBase)) {
    wsBase = normalizedBase.replace(/^https:\/\//i, 'wss://');
  } else if (/^http:\/\//i.test(normalizedBase)) {
    wsBase = normalizedBase.replace(/^http:\/\//i, 'ws://');
  } else if (/^wss?:\/\//i.test(normalizedBase)) {
    wsBase = normalizedBase;
  } else if (typeof window !== 'undefined' && window.location?.host) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const prefix = normalizedBase
      ? normalizedBase.startsWith('/')
        ? normalizedBase
        : `/${normalizedBase}`
      : '';
    wsBase = `${protocol}//${window.location.host}${prefix}`;
  } else {
    wsBase = `wss://${normalizedBase}`;
  }
  return `${wsBase}/api/v1/ws/tracking/${encodeURIComponent(bookingId)}?ticket=${encodeURIComponent(ticket)}`;
}

export interface NearbyHelperResponse {
  helper_id: string;
  profile_id: string;
  full_name: string;
  profile_photo_url: string | null;
  is_id_verified: boolean;
  trust_score: number;
  avg_rating: number;
  completed_jobs_count: number;
  bio: string | null;
  nearest_landmark: string | null;
  service_radius_km: number;
  distance_km: number;
  is_busy: boolean;
  categories: HelperCategorySummary[];
}

export interface GetHelpersNearbyParams {
  radius_km?: number;
  category_id?: string | null;
  limit?: number;
}

function normalizeNearbyHelper(h: NearbyHelperResponse): NearbyHelperResponse {
  return { ...h, profile_photo_url: toAbsoluteUrl(h.profile_photo_url) };
}

export function getHelpersNearby(
  latitude: number,
  longitude: number,
  params: GetHelpersNearbyParams = {},
  accessToken?: string
) {
  const q = new URLSearchParams();
  q.set('latitude', String(latitude));
  q.set('longitude', String(longitude));
  if (params.radius_km) q.set('radius_km', String(params.radius_km));
  if (params.category_id) q.set('category_id', params.category_id);
  if (params.limit) q.set('limit', String(params.limit));
  return request<NearbyHelperResponse[]>(`/api/v1/helpers/nearby?${q.toString()}`, {}, accessToken).then((list) =>
    list.map(normalizeNearbyHelper)
  );
}

// --- Address autocomplete (LocationIQ) ---
//
// A separate host/auth scheme from the UrgentHelp API (query-param key, no
// Bearer token) — deliberately bypasses the request() wrapper above, which
// is specific to API_BASE_URL + Bearer auth + the backend's error shape.
// Free tier, no credit card: https://locationiq.com/register

export interface AddressSuggestion {
  label: string;
  latitude: number;
  longitude: number;
}

// --- Messaging (REST + polling) ---
//
// The backend also offers a WebSocket ticket endpoint, but the WS upgrade is
// blocked at the infra/reverse-proxy level on the live deployment (verified
// directly: a real ws-ticket against every plausible path got a uniform 403
// at the handshake). The messaging API's own REST endpoints are documented
// as the fallback for exactly this case, so this app polls them instead.

export interface CounterpartySummary {
  id: string;
  full_name: string;
  profile_photo_url: string | null;
  role: 'customer' | 'helper';
  masked_phone: string;
  call_enabled?: boolean;
  is_online?: boolean;
}

export type MessageType = 'text' | 'image';

export interface MessageResponse {
  id: string;
  conversation_id: string;
  booking_id: string;
  sender_id: string;
  message_type: MessageType;
  content: string | null;
  media_key: string | null;
  media_url: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  booking_id: string;
  booking_status: BookingStatus;
  category_name: string | null;
  counterparty: CounterpartySummary;
  last_message: MessageResponse | null;
  unread_count: number;
  is_writable: boolean;
  read_only_after: string | null;
  call_enabled?: boolean;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedConversationsResponse {
  items: ConversationSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface ConversationHistoryResponse {
  conversation_id: string | null;
  booking_id: string;
  booking_status: BookingStatus;
  is_writable: boolean;
  read_only_after: string | null;
  call_enabled?: boolean;
  counterparty: CounterpartySummary | null;
  participants: CounterpartySummary[];
  items: MessageResponse[];
  total: number;
  page: number;
  page_size: number;
}

function normalizeCounterparty<T extends CounterpartySummary | null | undefined>(c: T): T {
  return c ? ({ ...c, profile_photo_url: toAbsoluteUrl(c.profile_photo_url) } as T) : c;
}

function normalizeMessage(m: MessageResponse): MessageResponse {
  return { ...m, media_url: toAbsoluteUrl(m.media_url) };
}

function normalizeConversationSummary(c: ConversationSummary): ConversationSummary {
  return {
    ...c,
    counterparty: normalizeCounterparty(c.counterparty),
    last_message: c.last_message ? normalizeMessage(c.last_message) : null,
  };
}

export function listConversations(page: number, pageSize: number, accessToken: string) {
  return request<PaginatedConversationsResponse>(
    `/api/v1/messages/conversations?page=${page}&page_size=${pageSize}`,
    {},
    accessToken
  ).then((res) => ({ ...res, items: res.items.map(normalizeConversationSummary) }));
}

export function getConversationHistory(bookingId: string, page: number, pageSize: number, accessToken: string) {
  return request<ConversationHistoryResponse>(
    `/api/v1/messages/${bookingId}?page=${page}&page_size=${pageSize}`,
    {},
    accessToken
  ).then((res) => ({
    ...res,
    counterparty: normalizeCounterparty(res.counterparty),
    participants: res.participants.map((p) => normalizeCounterparty(p)),
    items: res.items.map(normalizeMessage),
  }));
}

export function sendTextMessage(bookingId: string, content: string, accessToken: string) {
  return request<MessageResponse>(
    `/api/v1/messages/${bookingId}`,
    { method: 'POST', body: JSON.stringify({ content }) },
    accessToken
  ).then(normalizeMessage);
}

export function sendImageMessage(bookingId: string, file: File, caption: string | null, accessToken: string) {
  const form = new FormData();
  form.append('file', file);
  if (caption) form.append('caption', caption);
  return request<MessageResponse>(
    `/api/v1/messages/${bookingId}/image`,
    { method: 'POST', body: form },
    accessToken
  ).then(normalizeMessage);
}

export interface MarkMessagesReadResponse {
  booking_id: string;
  marked_count: number;
  read_at: string;
}

export function markMessagesRead(bookingId: string, accessToken: string) {
  return request<MarkMessagesReadResponse>(`/api/v1/messages/${bookingId}/read`, { method: 'POST' }, accessToken);
}

export async function searchAddress(query: string, limit = 5): Promise<AddressSuggestion[]> {
  const apiKey = import.meta.env.VITE_LOCATIONIQ_API_KEY;
  if (!apiKey || query.trim().length < 3) return [];

  const q = new URLSearchParams({
    key: apiKey,
    q: query.trim(),
    limit: String(limit),
    countrycodes: 'ng',
    format: 'json',
    normalizeaddress: '1',
  });

  const res = await fetch(`https://api.locationiq.com/v1/autocomplete?${q.toString()}`);
  if (!res.ok) return [];

  const body = await res.json().catch(() => null);
  if (!Array.isArray(body)) return [];

  return body.map((item: any) => ({
    label: item.display_name as string,
    latitude: Number(item.lat),
    longitude: Number(item.lon),
  }));
}

// --- Notifications (push tokens, in-app inbox, SSE stream, and preferences) ---

export type PushPlatform = 'web' | 'android' | 'ios';

export interface PushTokenResponse {
  id: string;
  user_id: string;
  platform: PushPlatform;
  is_active: boolean;
  last_seen_at: string;
  created_at: string;
}

export interface UnregisterPushTokenResponse {
  removed: boolean;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  event_type: string;
  title: string;
  body: string;
  data: Record<string, string> | null;
  read_at: string | null;
  created_at: string;
}

export interface PaginatedNotificationsResponse {
  items: NotificationItem[];
  total: number;
  unread_count: number;
  page: number;
  page_size: number;
}

export interface MarkAllReadResponse {
  marked_count: number;
}

export interface NotificationStreamTicketResponse {
  ticket: string;
  expires_in_seconds: number;
}

export function registerFcmToken(
  token: string,
  accessToken: string,
  platform: PushPlatform = 'web'
) {
  return request<PushTokenResponse>(
    '/api/v1/users/me/fcm-token',
    { method: 'PUT', body: JSON.stringify({ token, platform }) },
    accessToken
  );
}

export function unregisterFcmToken(token: string, accessToken: string) {
  return request<UnregisterPushTokenResponse>(
    '/api/v1/users/me/fcm-token',
    { method: 'DELETE', body: JSON.stringify({ token }) },
    accessToken
  );
}

export function listNotifications(
  accessToken: string,
  params: { unread_only?: boolean; page?: number; page_size?: number } = {}
) {
  const qs = new URLSearchParams();
  if (params.unread_only !== undefined) qs.set('unread_only', String(params.unread_only));
  if (params.page !== undefined) qs.set('page', String(params.page));
  if (params.page_size !== undefined) qs.set('page_size', String(params.page_size));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return request<PaginatedNotificationsResponse>(`/api/v1/notifications${suffix}`, {}, accessToken);
}

export function markNotificationRead(notificationId: string, accessToken: string) {
  return request<NotificationItem>(
    `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: 'POST' },
    accessToken
  );
}

export function markAllNotificationsRead(accessToken: string) {
  return request<MarkAllReadResponse>(
    '/api/v1/notifications/read-all',
    { method: 'POST' },
    accessToken
  );
}

export function issueNotificationStreamTicket(accessToken: string) {
  return request<NotificationStreamTicketResponse>(
    '/api/v1/notifications/stream-ticket',
    { method: 'POST' },
    accessToken
  );
}

export function buildNotificationStreamUrl(ticket: string, baseUrl: string = API_BASE_URL): string {
  const normalized = baseUrl.replace(/\/+$/, '');
  return `${normalized}/api/v1/notifications/stream?ticket=${encodeURIComponent(ticket)}`;
}

// --- Notification preferences (channel x event-type toggles) ---

export interface PreferenceItem {
  channel: string;
  event_type: string;
  enabled: boolean;
}

export function getNotificationPreferences(accessToken: string) {
  return request<{ preferences: PreferenceItem[] }>('/api/v1/notifications/preferences', {}, accessToken);
}

// Partial MERGE — only send the items that actually changed.
export function updateNotificationPreferences(items: PreferenceItem[], accessToken: string) {
  return request<{ preferences: PreferenceItem[] }>(
    '/api/v1/notifications/preferences',
    { method: 'PUT', body: JSON.stringify({ preferences: items }) },
    accessToken
  );
}

// --- Admin ---
//
// Namespaced `admin*` since several of these shadow customer/helper-facing
// shapes (e.g. a user list vs. a single profile). No admin account could be
// created to live-verify these against the backend (self-registration only
// allows customer/helper) — built to the documented schema, verified with
// mocked-API unit tests, pending a real admin account for a live smoke pass.

export interface AdminUserSummary {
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
  profile_photo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminHelperProfileSummary {
  id: string;
  bio: string | null;
  nearest_landmark: string | null;
  service_radius_km: number;
  is_available: boolean;
  certifications: string[];
  avg_rating: number;
  completed_jobs_count: number;
  categories: Category[];
}

export interface AdminVerificationBrief {
  id: string;
  document_type: IdentityDocumentType;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface AdminUserDetailResponse extends AdminUserSummary {
  address: string | null;
  address_type: HelperAddressType | null;
  latitude: number | null;
  longitude: number | null;
  helper_profile: AdminHelperProfileSummary | null;
  latest_verification: AdminVerificationBrief | null;
  active_bookings_count: number;
}

export interface AdminUserActionResponse {
  user: AdminUserSummary;
  expired_offers_count: number;
  reverted_bookings_count: number;
}

export interface PaginatedAdminUsersResponse {
  items: AdminUserSummary[];
  total: number;
  page: number;
  page_size: number;
}

export interface GetAdminUsersParams {
  role?: UserRole | null;
  is_active?: boolean | null;
  is_id_verified?: boolean | null;
  search?: string | null;
  page?: number;
  page_size?: number;
}

function normalizeAdminUserSummary(u: AdminUserSummary): AdminUserSummary {
  return { ...u, profile_photo_url: toAbsoluteUrl(u.profile_photo_url) };
}

function adminUsersQuery(params: GetAdminUsersParams) {
  const q = new URLSearchParams();
  if (params.role) q.set('role', params.role);
  if (params.is_active != null) q.set('is_active', String(params.is_active));
  if (params.is_id_verified != null) q.set('is_id_verified', String(params.is_id_verified));
  if (params.search) q.set('search', params.search);
  if (params.page) q.set('page', String(params.page));
  if (params.page_size) q.set('page_size', String(params.page_size));
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export function adminListUsers(params: GetAdminUsersParams, accessToken: string) {
  return request<PaginatedAdminUsersResponse>(`/api/v1/admin/users${adminUsersQuery(params)}`, {}, accessToken).then(
    (res) => ({ ...res, items: res.items.map(normalizeAdminUserSummary) })
  );
}

export function adminGetUser(userId: string, accessToken: string) {
  return request<AdminUserDetailResponse>(`/api/v1/admin/users/${userId}`, {}, accessToken).then((u) => ({
    ...u,
    profile_photo_url: toAbsoluteUrl(u.profile_photo_url),
  }));
}

export function adminSuspendUser(userId: string, accessToken: string) {
  return request<AdminUserActionResponse>(`/api/v1/admin/users/${userId}/suspend`, { method: 'POST' }, accessToken).then(
    (res) => ({ ...res, user: normalizeAdminUserSummary(res.user) })
  );
}

export function adminActivateUser(userId: string, accessToken: string) {
  return request<AdminUserActionResponse>(`/api/v1/admin/users/${userId}/activate`, { method: 'POST' }, accessToken).then(
    (res) => ({ ...res, user: normalizeAdminUserSummary(res.user) })
  );
}

export interface AdminVerificationItem {
  id: string;
  user_id: string;
  user_full_name: string;
  user_phone: string;
  user_email: string | null;
  user_email_verified: boolean;
  user_role: UserRole;
  document_type: IdentityDocumentType;
  document_url: string;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface PaginatedAdminVerificationsResponse {
  items: AdminVerificationItem[];
  total: number;
  page: number;
  page_size: number;
}

export function adminListVerifications(
  params: { status?: 'pending' | 'approved' | 'rejected' | null; includeAll?: boolean; page?: number; page_size?: number },
  accessToken: string
) {
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.includeAll) q.set('include_all', 'true');
  if (params.page) q.set('page', String(params.page));
  if (params.page_size) q.set('page_size', String(params.page_size));
  const qs = q.toString();
  return request<PaginatedAdminVerificationsResponse>(
    `/api/v1/admin/verifications${qs ? `?${qs}` : ''}`,
    {},
    accessToken
  ).then((res) => ({ ...res, items: res.items.map((v) => ({ ...v, document_url: toAbsoluteUrl(v.document_url) })) }));
}

export function adminApproveVerification(verificationId: string, accessToken: string) {
  return request<AdminVerificationItem>(
    `/api/v1/admin/verifications/${verificationId}/approve`,
    { method: 'POST' },
    accessToken
  );
}

export function adminRejectVerification(verificationId: string, rejectionReason: string, accessToken: string) {
  return request<AdminVerificationItem>(
    `/api/v1/admin/verifications/${verificationId}/reject`,
    { method: 'POST', body: JSON.stringify({ rejection_reason: rejectionReason }) },
    accessToken
  );
}

export function adminListCategories(accessToken: string, includeInactive = true) {
  return request<Category[]>(`/api/v1/admin/categories?include_inactive=${includeInactive}`, {}, accessToken);
}

export interface CreateCategoryPayload {
  name: string;
  slug?: string | null;
  description?: string | null;
  base_price_ngn: number;
  is_active?: boolean;
}

export interface UpdateCategoryPayload {
  name?: string | null;
  slug?: string | null;
  description?: string | null;
  base_price_ngn?: number | null;
  is_active?: boolean | null;
}

export function adminCreateCategory(payload: CreateCategoryPayload, accessToken: string) {
  return request<Category>('/api/v1/admin/categories', { method: 'POST', body: JSON.stringify(payload) }, accessToken);
}

export function adminUpdateCategory(categoryId: string, payload: UpdateCategoryPayload, accessToken: string) {
  return request<Category>(
    `/api/v1/admin/categories/${categoryId}`,
    { method: 'PUT', body: JSON.stringify(payload) },
    accessToken
  );
}

export function adminDeleteCategory(categoryId: string, accessToken: string) {
  return request<void>(`/api/v1/admin/categories/${categoryId}`, { method: 'DELETE' }, accessToken);
}

export interface AdminBookingItem extends BookingResponse {
  customer_name: string | null;
  helper_name: string | null;
}

export interface PaginatedAdminBookingsResponse {
  items: AdminBookingItem[];
  total: number;
  page: number;
  page_size: number;
}

export interface GetAdminBookingsParams {
  status?: BookingStatus | null;
  date_from?: string | null;
  date_to?: string | null;
  category_id?: string | null;
  page?: number;
  page_size?: number;
}

function adminBookingsQuery(params: GetAdminBookingsParams) {
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.date_from) q.set('date_from', params.date_from);
  if (params.date_to) q.set('date_to', params.date_to);
  if (params.category_id) q.set('category_id', params.category_id);
  if (params.page) q.set('page', String(params.page));
  if (params.page_size) q.set('page_size', String(params.page_size));
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export function adminListBookings(params: GetAdminBookingsParams, accessToken: string) {
  return request<PaginatedAdminBookingsResponse>(`/api/v1/admin/bookings${adminBookingsQuery(params)}`, {}, accessToken);
}

export interface WeeklyComparisonStats {
  current_7d_count: number;
  previous_7d_count: number;
  delta: number;
  percent_change: number | null;
}

export interface BookingStatsResponse {
  total_bookings: number;
  counts_by_status: Partial<Record<BookingStatus, number>>;
  weekly_comparison: WeeklyComparisonStats;
  as_of: string;
}

export function adminGetBookingStats(accessToken: string) {
  return request<BookingStatsResponse>('/api/v1/admin/bookings/stats', {}, accessToken);
}

// Same endpoint customers/helpers use to fetch their own booking — the
// backend explicitly allows admin as a third caller (see its OpenAPI
// description: "Return booking details for the customer, assigned/offered
// helper, or admin"). Used for the admin booking detail page since there's
// no dedicated /admin/bookings/{id} endpoint.
export function adminGetBooking(bookingId: string, accessToken: string) {
  return request<BookingResponse>(`/api/v1/bookings/${bookingId}`, {}, accessToken);
}

export interface AdminDisputeItem {
  id: string;
  booking_id: string;
  booking_status: BookingStatus;
  category_name: string | null;
  agreed_price: number | null;
  customer_id: string;
  customer_name: string | null;
  helper_id: string | null;
  helper_name: string | null;
  opened_by: string;
  opener_name: string | null;
  reason: string;
  details: string;
  evidence_photo_urls: string[];
  status: DisputeStatus;
  resolved_by: string | null;
  resolution_notes: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedAdminDisputesResponse {
  items: AdminDisputeItem[];
  total: number;
  page: number;
  page_size: number;
}

function normalizeAdminDispute(d: AdminDisputeItem): AdminDisputeItem {
  return { ...d, evidence_photo_urls: d.evidence_photo_urls.map((u) => toAbsoluteUrl(u)) };
}

export function adminListDisputes(
  params: { status?: DisputeStatus | null; includeAll?: boolean; page?: number; page_size?: number },
  accessToken: string
) {
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.includeAll) q.set('include_all', 'true');
  if (params.page) q.set('page', String(params.page));
  if (params.page_size) q.set('page_size', String(params.page_size));
  const qs = q.toString();
  return request<PaginatedAdminDisputesResponse>(
    `/api/v1/admin/disputes${qs ? `?${qs}` : ''}`,
    {},
    accessToken
  ).then((res) => ({ ...res, items: res.items.map(normalizeAdminDispute) }));
}

export function adminResolveDispute(
  disputeId: string,
  outcome: 'release_to_helper' | 'refund_customer',
  resolutionNotes: string,
  accessToken: string
) {
  return request<AdminDisputeItem>(
    `/api/v1/admin/disputes/${disputeId}/resolve`,
    { method: 'POST', body: JSON.stringify({ outcome, resolution_notes: resolutionNotes }) },
    accessToken
  ).then(normalizeAdminDispute);
}

export type AdminPayoutStatus = 'pending' | 'processing' | 'success' | 'failed';

export interface AdminPayoutItem {
  id: string;
  payment_id: string;
  booking_id: string;
  helper_id: string;
  payout_type: 'job_settlement' | 'cancellation_compensation';
  amount_kobo: number;
  amount_ngn: number;
  transfer_reference: string;
  transfer_code: string | null;
  status: AdminPayoutStatus;
  scheduled_release_at: string | null;
  requires_review: boolean;
  failure_reason: string | null;
  settled_at: string | null;
  created_at: string;
  updated_at: string;
  helper_name: string | null;
  helper_phone: string | null;
  booking_status: BookingStatus | null;
}

export interface PaginatedAdminPayoutsResponse {
  items: AdminPayoutItem[];
  total: number;
  page: number;
  page_size: number;
  counts_by_status?: Record<string, number>;
}

// Defaults to status=failed server-side when omitted, same as the ops queue
// this is meant for — see its OpenAPI summary ("ops monitoring").
export function adminListPayouts(
  params: { status?: AdminPayoutStatus | null; includeAll?: boolean; page?: number; page_size?: number },
  accessToken: string
) {
  const q = new URLSearchParams();
  if (params.status) q.set('status', params.status);
  if (params.includeAll) q.set('include_all', 'true');
  if (params.page) q.set('page', String(params.page));
  if (params.page_size) q.set('page_size', String(params.page_size));
  const qs = q.toString();
  return request<PaginatedAdminPayoutsResponse>(`/api/v1/admin/payouts${qs ? `?${qs}` : ''}`, {}, accessToken);
}

export function adminRetryPayout(payoutId: string, accessToken: string) {
  return request<AdminPayoutItem>(`/api/v1/admin/payouts/${payoutId}/retry`, { method: 'POST' }, accessToken);
}

export function adminSyncPayout(payoutId: string, accessToken: string) {
  return request<AdminPayoutItem>(`/api/v1/admin/payouts/${payoutId}/sync`, { method: 'POST' }, accessToken);
}
