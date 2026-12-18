// API Configuration
const API_BASE =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000/api'
    : 'https://interview-intelliqai.onrender.com/api';

// Frozen list of supported technical interview domains (21 domains)
const TECH_DOMAINS = Object.freeze([
  'JavaScript',
  'Python',
  'Java',
  'C++',
  'React',
  'Node.js',
  'Data Structures',
  'Algorithms',
  'System Design',
  'Database',
  'Machine Learning',
  'DevOps',
  'Cybersecurity',
  'PHP',
  'TypeScript',
  'Vue.js',
  'Angular',
  'MongoDB',
  'SQL',
  'AWS',
  'Docker'
]);
window.TECH_DOMAINS = TECH_DOMAINS;

const PREFERRED_DOMAIN_KEY = 'ip_preferred_domain';

// Token & session management
const Auth = {
  setToken: (token) => localStorage.setItem('ip_token', token),
  getToken: () => localStorage.getItem('ip_token'),
  removeToken: () => localStorage.removeItem('ip_token'),
  setUser: (user) => localStorage.setItem('ip_user', JSON.stringify(user)),
  getUser: () => {
    try {
      return JSON.parse(localStorage.getItem('ip_user'));
    } catch {
      return null;
    }
  },
  removeUser: () => localStorage.removeItem('ip_user'),
  isLoggedIn: () => !!localStorage.getItem('ip_token'),
  setPreferredDomain: (domain) => {
    if (domain) {
      sessionStorage.setItem(PREFERRED_DOMAIN_KEY, domain);
    } else {
      sessionStorage.removeItem(PREFERRED_DOMAIN_KEY);
    }
  },
  getPreferredDomain: () => sessionStorage.getItem(PREFERRED_DOMAIN_KEY) || '',
  clearPreferredDomain: () => sessionStorage.removeItem(PREFERRED_DOMAIN_KEY),
  logout: () => {
    localStorage.removeItem('ip_token');
    localStorage.removeItem('ip_user');
    sessionStorage.removeItem(PREFERRED_DOMAIN_KEY);
    window.location.href = '/';
  }
};

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Safely renders fenced code blocks (```lang ... ```) and inline `code`
 * while HTML-escaping all text so AI output is clean and XSS-safe.
 */
function formatAiRichText(raw) {
  if (!raw) return '';
  const str = String(raw);
  const parts = str.split(/(```[\w-]*\n?[\s\S]*?```)/g);

  return parts
    .map((part) => {
      const fenceMatch = part.match(/^```([\w-]*)\n?([\s\S]*?)```$/);
      if (fenceMatch) {
        const code = escapeHtml(fenceMatch[2].replace(/\n$/, ''));
        return `<pre class="ai-code-block"><code>${code}</code></pre>`;
      }

      const escaped = escapeHtml(part);
      const withInlineCode = escaped.replace(
        /`([^`\n]+)`/g,
        '<code class="ai-inline-code">$1</code>'
      );
      return withInlineCode.replace(/\n/g, '<br>');
    })
    .join('');
}

/**
 * Fetch wrapper with AbortController cancellation, cold-start notification,
 * timeout protection, and structured error classification.
 */
async function apiRequest(endpoint, options = {}) {
  const {
    timeoutMs = 25000,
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
    typeof onSlowRequest === 'function'
      ? setTimeout(() => onSlowRequest(), slowThresholdMs)
      : null;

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

// Accessible toast notifications using inline SVG icons (no missing glyphs)
function showToast(message, type = 'info') {
  const palette = {
    success: { bg: '#5F6E4F', border: '#4A573D', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F4EFE6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>' },
    error: { bg: '#B5573B', border: '#96442C', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F4EFE6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' },
    warning: { bg: '#C9963F', border: '#A3772C', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#201B16" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>', text: '#201B16' },
    info: { bg: '#34415A', border: '#273145', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F4EFE6" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>' }
  };

  const config = palette[type] || palette.info;
  const toast = document.createElement('div');
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  toast.style.cssText = `
    position: fixed; top: 20px; right: 20px; z-index: 9999;
    background: ${config.bg}; color: ${config.text || '#F4EFE6'};
    border: 1px solid ${config.border};
    padding: 12px 18px; border-radius: 14px;
    font-family: 'Source Sans 3', system-ui, -apple-system, sans-serif; font-size: 14px; font-weight: 600;
    box-shadow: 0 14px 36px rgba(60, 40, 20, 0.22);
    animation: ipSlideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
    max-width: min(340px, calc(100vw - 32px));
    overflow-wrap: anywhere; word-break: break-word;
    display: flex; align-items: center; gap: 10px;
  `;

  const iconWrap = document.createElement('span');
  iconWrap.style.cssText = 'display:inline-flex;flex-shrink:0;';
  iconWrap.innerHTML = config.icon;

  const msgSpan = document.createElement('span');
  msgSpan.textContent = message;

  toast.append(iconWrap, msgSpan);
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'ipSlideOut 0.22s ease forwards';
    setTimeout(() => toast.remove(), 220);
  }, 3200);
}

// Format duration
function formatDuration(seconds) {
  if (!seconds) return '0m 0s';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

// Format date
function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

// Score color (warm ceramic palette)
function getScoreColor(score) {
  if (score >= 80) return '#5F6E4F';
  if (score >= 60) return '#A3772C';
  if (score >= 40) return '#B5573B';
  return '#9E2A2B';
}

function getScoreLabel(score) {
  if (score >= 80) return 'Excellent';
  if (score >= 60) return 'Good';
  if (score >= 40) return 'Fair';
  return 'Needs Work';
}

// Inject toast keyframes once (respecting reduced motion)
if (!document.getElementById('ip-toast-styles')) {
  const style = document.createElement('style');
  style.id = 'ip-toast-styles';
  style.textContent = `
    @keyframes ipSlideIn { from { transform: translate3d(24px, 0, 0); opacity: 0; } to { transform: translate3d(0, 0, 0); opacity: 1; } }
    @keyframes ipSlideOut { from { transform: translate3d(0, 0, 0); opacity: 1; } to { transform: translate3d(24px, 0, 0); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) {
      @keyframes ipSlideIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes ipSlideOut { from { opacity: 1; } to { opacity: 0; } }
    }
  `;
  document.head.appendChild(style);
}
