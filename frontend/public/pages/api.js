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

function prettifySingleLineCode(code) {
  const trimmed = String(code || '').trim();
  if (trimmed.includes('\n') || trimmed.length < 24) return trimmed;
  if (!/[{};]/.test(trimmed)) return trimmed;

  let out = '';
  let indent = 0;
  let quote = null;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    const prev = trimmed[i - 1];
    if (quote) {
      out += ch;
      if (ch === quote && prev !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      out += ch;
    } else if (ch === '{') {
      indent += 1;
      out += ' {\n' + '  '.repeat(indent);
    } else if (ch === '}') {
      indent = Math.max(0, indent - 1);
      out = out.trimEnd() + '\n' + '  '.repeat(indent) + '}';
      if (trimmed[i + 1] && trimmed[i + 1] !== ';' && trimmed[i + 1] !== ')') {
        out += '\n' + '  '.repeat(indent);
      }
    } else if (ch === ';' && trimmed[i + 1] && trimmed[i + 1] !== '}') {
      out += ';\n' + '  '.repeat(indent);
    } else {
      out += ch;
    }
  }
  return out.replace(/\n{3,}/g, '\n\n').replace(/ +\n/g, '\n').trim();
}

function highlightCodeSafe(code) {
  const formatted = prettifySingleLineCode(code);
  const tokenRegex =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|async|await|return|if|else|for|while|switch|case|break|default|try|catch|finally|throw|new|class|extends|import|from|export|true|false|null|undefined|None|True|False|def|elif|pass|with|as|in|not|and|or|public|private|static|void|int|string|bool|SELECT|FROM|WHERE|JOIN|GROUP BY|ORDER BY|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE)\b|\b(\d+(?:\.\d+)?)\b|\b([a-zA-Z_]\w*)(?=\s*\()/g;

  let result = '';
  let lastIdx = 0;
  let match;
  while ((match = tokenRegex.exec(formatted)) !== null) {
    if (match.index > lastIdx) {
      result += escapeHtml(formatted.slice(lastIdx, match.index));
    }
    const [full, comment, str, kw, num, fn] = match;
    if (comment) result += `<span class="tok-com">${escapeHtml(comment)}</span>`;
    else if (str) result += `<span class="tok-str">${escapeHtml(str)}</span>`;
    else if (kw) result += `<span class="tok-kw">${escapeHtml(kw)}</span>`;
    else if (num) result += `<span class="tok-num">${escapeHtml(num)}</span>`;
    else if (fn) result += `<span class="tok-fn">${escapeHtml(fn)}</span>`;
    else result += escapeHtml(full);
    lastIdx = tokenRegex.lastIndex;
  }
  if (lastIdx < formatted.length) {
    result += escapeHtml(formatted.slice(lastIdx));
  }
  return result;
}

function renderCodeBlockHtml(lang, rawCode) {
  const label = (lang || 'code').trim().toUpperCase();
  const highlighted = highlightCodeSafe(rawCode.replace(/\n$/, ''));
  return `<div class="ai-code-card"><div class="ai-code-header"><span>${escapeHtml(label)}</span></div><pre class="ai-code-block"><code>${highlighted}</code></pre></div>`;
}

/**
 * Safely renders fenced code blocks (```lang ... ```), multi-statement inline snippets,
 * and un-fenced code blocks with syntax highlighting while HTML-escaping all text.
 */
function formatAiRichText(raw) {
  if (!raw) return '';
  const str = String(raw);
  const parts = str.split(/(```[\w+-]*[ \t]*\n?[\s\S]*?```)/g);

  return parts
    .map((part) => {
      const fenceMatch = part.match(/^```([\w+-]*)[ \t]*\n?([\s\S]*?)```$/);
      if (fenceMatch) {
        return renderCodeBlockHtml(fenceMatch[1], fenceMatch[2]);
      }

      // Promote inline backtick spans that contain multi-statement code into full code blocks
      const promoted = part.replace(/`([^`]+)`/g, (m, inner) => {
        const looksLikeBlock =
          inner.includes('\n') ||
          (inner.length > 26 && (/[{};]/.test(inner) || /=>|\b(def|SELECT|function)\b/.test(inner)));
        if (looksLikeBlock) {
          return `\n\`\`\`code\n${inner}\n\`\`\`\n`;
        }
        return m;
      });

      if (promoted !== part && promoted.includes('```')) {
        return formatAiRichText(promoted);
      }

      // Auto-detect un-fenced multi-statement code in plain text (e.g. "Consider this code: function ... { ... } What...")
      const unfencedMatch = part.match(
        /(^|[:\n]\s*)((?:(?:const|let|var|async\s+function|function|class|def|import|from)\s+[^\n]*|\b(?:for|while|if)\s*\([^)]*\)\s*\{)[\s\S]*?[\};])(?=\s*(?:\n|$|[A-Z][a-z]+\s))/
      );
      if (unfencedMatch && unfencedMatch[2].length > 22 && /[{};]/.test(unfencedMatch[2])) {
        const idx = part.indexOf(unfencedMatch[2]);
        const before = part.slice(0, idx);
        const codeText = unfencedMatch[2];
        const after = part.slice(idx + codeText.length);
        return `${formatAiRichText(before)}${renderCodeBlockHtml('code', codeText)}${formatAiRichText(after)}`;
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

// Inject toast & signature IntelliqAI loader styles once (respecting reduced motion)
if (!document.getElementById('ip-toast-styles')) {
  const style = document.createElement('style');
  style.id = 'ip-toast-styles';
  style.textContent = `
    @keyframes ipSlideIn { from { transform: translate3d(24px, 0, 0); opacity: 0; } to { transform: translate3d(0, 0, 0); opacity: 1; } }
    @keyframes ipSlideOut { from { transform: translate3d(0, 0, 0); opacity: 1; } to { transform: translate3d(24px, 0, 0); opacity: 0; } }
    @keyframes iqOrbit { to { transform: rotate(360deg); } }
    @keyframes iqCadence {
      0%, 100% { transform: scaleY(0.45); opacity: 0.55; }
      50% { transform: scaleY(1); opacity: 1; }
    }
    .iq-loader-wrap {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; gap: 14px; padding: 40px 20px;
    }
    .iq-loader-card {
      background: rgba(244, 239, 230, 0.88);
      backdrop-filter: blur(18px) saturate(140%);
      -webkit-backdrop-filter: blur(18px) saturate(140%);
      border: 1px solid rgba(255, 255, 255, 0.65);
      border-radius: 26px;
      padding: 34px 38px;
      max-width: 420px;
      width: 100%;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7), 0 24px 64px rgba(60, 40, 20, 0.14);
      display: flex; flex-direction: column; align-items: center; gap: 14px;
    }
    .iq-emblem {
      position: relative; width: 64px; height: 64px;
      display: inline-flex; align-items: center; justify-content: center;
    }
    .iq-orbit-ring {
      position: absolute; inset: 0;
      animation: iqOrbit 7s linear infinite;
    }
    .iq-cadence-bars {
      display: inline-flex; align-items: center; gap: 5px; height: 26px;
    }
    .iq-bar {
      width: 5px; height: 24px; border-radius: 9999px;
      transform-origin: center;
      animation: iqCadence 1.15s ease-in-out infinite;
    }
    .iq-bar.clay { background: #B5573B; animation-delay: 0s; }
    .iq-bar.ochre { background: #C9963F; height: 28px; animation-delay: 0.18s; }
    .iq-bar.moss { background: #5F6E4F; height: 20px; animation-delay: 0.36s; }
    .iq-loader-title {
      font-family: 'Fraunces', Georgia, serif;
      font-size: 20px; font-weight: 600; color: #201B16; line-height: 1.25;
    }
    .iq-loader-sub {
      font-family: 'Source Sans 3', system-ui, sans-serif;
      font-size: 14px; color: #5B5249; max-width: 320px;
    }
    .iq-motto-pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 12px; border-radius: 9999px;
      background: rgba(255, 255, 255, 0.6);
      border: 1px solid rgba(32, 27, 22, 0.1);
      font-size: 11px; font-weight: 700; letter-spacing: 0.6px;
      text-transform: uppercase; color: #5B5249;
    }
    .iq-motto-pill strong { color: #B5573B; }
    .ai-code-card {
      margin: 14px 0;
      border-radius: 14px;
      overflow: hidden;
      background: #201B16;
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 10px 28px rgba(32, 27, 22, 0.16);
      text-align: left;
    }
    .ai-code-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 7px 14px;
      background: rgba(255, 255, 255, 0.06);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      font-family: 'Source Sans 3', system-ui, sans-serif;
      font-size: 11px; font-weight: 700; letter-spacing: 0.8px;
      color: #C9963F;
    }
    .ai-code-card .ai-code-block {
      margin: 0; border-radius: 0; background: transparent;
      padding: 14px 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 13.5px; font-weight: 400; line-height: 1.6;
      color: #F4EFE6; overflow-x: auto; white-space: pre;
    }
    .tok-kw { color: #F2C97D; font-weight: 600; }
    .tok-str { color: #A8C686; }
    .tok-num { color: #E8997E; }
    .tok-fn { color: #8AB4F8; }
    .tok-com { color: #9E9388; font-style: italic; }
    @media (prefers-reduced-motion: reduce) {
      @keyframes ipSlideIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes ipSlideOut { from { opacity: 1; } to { opacity: 0; } }
      .iq-orbit-ring, .iq-bar { animation: none !important; }
    }
  `;
  document.head.appendChild(style);
}

/**
 * Renders the signature IntelliqAI loading emblem + motto ("Master Every Technical Interview").
 */
function createIntelliqLoaderHtml({
  title = 'Preparing your session...',
  subtitle = 'Setting up your interview workspace',
  card = false,
  titleId = '',
  subId = ''
} = {}) {
  const titleAttr = titleId ? ` id="${escapeHtml(titleId)}"` : '';
  const subAttr = subId ? ` id="${escapeHtml(subId)}"` : '';
  const inner = `
    <div class="iq-emblem" aria-hidden="true">
      <svg class="iq-orbit-ring" width="64" height="64" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="29" stroke="#B5573B" stroke-opacity="0.22" stroke-width="1.5"/>
        <path d="M32 3a29 29 0 0 1 25.1 14.5" stroke="#B5573B" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M32 61a29 29 0 0 1-24.2-13" stroke="#C9963F" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <div class="iq-cadence-bars">
        <span class="iq-bar clay"></span>
        <span class="iq-bar ochre"></span>
        <span class="iq-bar moss"></span>
      </div>
    </div>
    <div class="iq-loader-title"${titleAttr}>${escapeHtml(title)}</div>
    <div class="iq-loader-sub"${subAttr}>${escapeHtml(subtitle)}</div>
    <div class="iq-motto-pill"><strong>iQ</strong> Master Every Technical Interview</div>
  `;

  return card
    ? `<div class="iq-loader-card">${inner}</div>`
    : `<div class="iq-loader-wrap">${inner}</div>`;
}
