// Shared API and Auth helpers matching the backend & post-login pages

export const API_BASE =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000/api'
    : 'https://interview-intelliqai.onrender.com/api';

const PREFERRED_DOMAIN_KEY = 'ip_preferred_domain';

export const Auth = {
  setToken: (token) => localStorage.setItem('ip_token', token),
  getToken: () => localStorage.getItem('ip_token'),
  setUser: (user) => localStorage.setItem('ip_user', JSON.stringify(user)),
  isLoggedIn: () => !!localStorage.getItem('ip_token'),
  setPreferredDomain: (domain) => {
    if (domain) {
      sessionStorage.setItem(PREFERRED_DOMAIN_KEY, domain);
    } else {
      sessionStorage.removeItem(PREFERRED_DOMAIN_KEY);
    }
  }
};

export function getDashboardUrl() {
  return '/pages/dashboard.html';
}

export async function apiRequest(endpoint, options = {}) {
  const {
    timeoutMs = 55000,
    slowThresholdMs = 3500,
    onSlowRequest = null,
    signal: externalSignal = null,
    headers: customHeaders = {},
    ...fetchOptions
  } = options;

  const token = Auth.getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...customHeaders
  };

  const controller = new AbortController();
  let timedOut = false;

  const forwardAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      const abortErr = new Error('Request cancelled');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    externalSignal.addEventListener('abort', forwardAbort, { once: true });
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const slowId =
    typeof onSlowRequest === 'function' ? setTimeout(() => onSlowRequest(), slowThresholdMs) : null;

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...fetchOptions,
      headers,
      signal: controller.signal
    });

    let data = {};
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = text ? { message: text } : {};
    }

    if (!response.ok) {
      const validationMsg =
        Array.isArray(data.errors) && data.errors.length > 0 ? data.errors[0].msg : null;
      const err = new Error(
        data.message || validationMsg || `Request failed with status ${response.status}`
      );
      err.status = response.status;
      err.isRetryable = response.status >= 500 || response.status === 429;
      throw err;
    }

    return data;
  } catch (error) {
    if (error.name === 'AbortError') {
      if (timedOut) {
        const timeoutErr = new Error(
          'Server took too long to respond (cold start or network delay). Please retry.'
        );
        timeoutErr.isRetryable = true;
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      throw error;
    }

    if (
      error instanceof TypeError ||
      error.message.includes('Failed to fetch') ||
      error.message.includes('NetworkError')
    ) {
      const netErr = new Error(
        'Cannot reach the server right now. Check your connection or retry in a moment.'
      );
      netErr.isRetryable = true;
      throw netErr;
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
    if (slowId !== null) clearTimeout(slowId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', forwardAbort);
    }
  }
}
