import { API_BASE_URL } from '../config';

export const AUTH_STORAGE_KEYS = {
  customer: {
    token: 'selfpie_customer_token',
    user: 'selfpie_customer_user',
  },
  merchant: {
    token: 'selfpie_merchant_token',
    user: 'selfpie_merchant_user',
  },
};

export function getStoredToken(role) {
  const resolvedRole = role || (window.location.pathname.startsWith('/merchant') ? 'merchant' : 'customer');
  return localStorage.getItem(AUTH_STORAGE_KEYS[resolvedRole].token);
}

export function clearStoredAuth(role) {
  const keys = AUTH_STORAGE_KEYS[role];
  if (!keys) return;
  localStorage.removeItem(keys.token);
  localStorage.removeItem(keys.user);
  window.dispatchEvent(new CustomEvent('selfpie:auth-changed', { detail: { role } }));
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, options = {}) {
  const { role, body, headers: customHeaders = {}, skipAuth = false, ...rest } = options;
  const resolvedRole = role || (window.location.pathname.startsWith('/merchant') ? 'merchant' : 'customer');

  const headers = { ...customHeaders };
  if (!(body instanceof FormData) && body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (!skipAuth) {
    const token = getStoredToken(resolvedRole);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers,
    body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const payload = await response.json().catch(() => ({}));

  if (response.status === 401 && !skipAuth) {
    clearStoredAuth(resolvedRole);
    throw new ApiError(payload.message || 'Session expired. Please log in again.', 401, payload);
  }

  if (response.status === 403) {
    throw new ApiError(payload.message || 'Access denied for this action.', 403, payload);
  }

  if (!response.ok || payload.success === false) {
    throw new ApiError(payload.message || payload.error || `Request failed (${response.status})`, response.status, payload);
  }

  return payload;
}
