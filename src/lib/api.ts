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

function redactBody(raw: RequestInit['body']) {
  if (typeof raw !== 'string') return raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && 'password' in parsed) {
      return { ...parsed, password: '[redacted]' };
    }
    return parsed;
  } catch {
    return raw;
  }
}

function extractErrorMessage(body: any): string {
  if (!body) return 'Something went wrong. Please try again.';
  if (typeof body.detail === 'string') return body.detail;
  if (Array.isArray(body.detail)) {
    return body.detail.map((e: any) => e?.msg ?? JSON.stringify(e)).join(' ');
  }
  return 'Something went wrong. Please try again.';
}

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const method = options.method ?? 'GET';
  const url = `${API_BASE_URL}${path}`;
  const requestId = Math.random().toString(36).slice(2, 10);
  const startedAt = Date.now();

  console.log(`[UrgentHelp API] → ${requestId} ${method} ${path}`, redactBody(options.body));

  const controller = new AbortController();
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
  latitude: number | null;
  longitude: number | null;
  profile_photo_url: string | null;
}

export interface UpdateProfilePayload {
  full_name?: string | null;
  address?: string | null;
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

export function getMe(accessToken: string) {
  return request<UserProfile>('/api/v1/users/me', {}, accessToken);
}

export function updateProfile(payload: UpdateProfilePayload, accessToken: string) {
  return request<UserProfile>(
    '/api/v1/users/me',
    { method: 'PUT', body: JSON.stringify(payload) },
    accessToken
  );
}

export function uploadProfilePhoto(file: File, accessToken: string) {
  const form = new FormData();
  form.append('file', file);
  return request<UserProfile>(
    '/api/v1/users/me/photo',
    { method: 'POST', body: form },
    accessToken
  );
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
  );
}

// API phones are stored in E.164-ish form (234XXXXXXXXXX); the UI works with
// local digits without a leading zero, matching toApiPhone's input.
export function fromApiPhone(apiPhone: string) {
  return apiPhone.replace(/^\+?234/, '').replace(/^0+/, '');
}
