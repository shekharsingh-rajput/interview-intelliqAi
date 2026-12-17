// Lazy-loaded authentication & footer info modal module

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const CLOSE_SVG = `
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <line x1="18" y1="6" x2="6" y2="18"></line>
    <line x1="6" y1="6" x2="18" y2="18"></line>
  </svg>`;

const EYE_OPEN_SVG = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>`;

const EYE_OFF_SVG = `
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
    <line x1="1" y1="1" x2="23" y2="23"></line>
  </svg>`;

const SPINNER_SVG = `
  <svg class="btn-spinner" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity="0.25" stroke-width="3"></circle>
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"></path>
  </svg>`;

const INFO_CONTENT = {
  privacy: {
    title: 'Privacy Policy',
    sub: 'How IntelliqAI handles your account and practice data',
    body: `
      <div class="info-copy">
        <p><strong>Account &amp; Session Data:</strong> We collect only the name, email address, and encrypted password hash needed to authenticate your account and persist your interview history.</p>
        <p><strong>Camera Practice:</strong> Optional webcam practice runs locally in your browser via WebRTC. IntelliqAI does not record, store, or transmit video or audio streams to our servers.</p>
        <p><strong>AI Evaluation:</strong> Your typed interview responses are sent securely to generate feedback and scores for your personal dashboard.</p>
      </div>`
  },
  terms: {
    title: 'Terms of Service',
    sub: 'Guidelines for using IntelliqAI',
    body: `
      <div class="info-copy">
        <p><strong>Intended Use:</strong> IntelliqAI is a technical interview preparation platform designed for personal skill development and mock interview practice.</p>
        <p><strong>Fair Usage:</strong> Automated scraping, credential sharing, or abusive request bursts are rate-limited to protect service availability for all learners.</p>
        <p><strong>Content Accuracy:</strong> AI-generated questions and feedback are provided as study guidance; always verify critical production decisions against official documentation.</p>
      </div>`
  },
  contact: {
    title: 'Contact Us',
    sub: 'Questions, feedback, or partnership inquiries',
    body: `
      <div class="info-copy">
        <p><strong>Support &amp; Feedback:</strong> Have a domain request, bug report, or suggestion for IntelliqAI? Reach out to the BangGang engineering team.</p>
        <p><strong>Repository:</strong> <a class="inline-link" href="https://github.com/shekharsingh-rajput/interview-intelliqAi" target="_blank" rel="noopener noreferrer">github.com/shekharsingh-rajput/interview-intelliqAi</a></p>
        <p><strong>Response Window:</strong> We typically respond to issue reports and feature requests within 1–2 business days.</p>
      </div>`
  }
};

let mounted = false;
let activeModalType = null;
let lastTriggerEl = null;
let activeAbortController = null;
let isSubmitting = false;
let selectedDomain = '';
let lastFailedAction = null;

function buildDomainOptions() {
  const domains = window.TECH_DOMAINS || [];
  return [
    '<option value="">Choose a domain later on dashboard</option>',
    ...domains.map((d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`)
  ].join('');
}

function mountModals() {
  if (mounted) return;
  const root = document.getElementById('modalRoot');
  if (!root) return;

  root.innerHTML = `
    <!-- LOGIN MODAL -->
    <div class="modal-overlay" id="loginModal" role="dialog" aria-modal="true" aria-labelledby="loginModalTitle" aria-hidden="true">
      <div class="modal-box">
        <button type="button" class="modal-close" data-close-modal="login" aria-label="Close modal">
          ${CLOSE_SVG}
        </button>
        <h2 class="modal-title" id="loginModalTitle">Welcome back</h2>
        <p class="modal-sub">Sign in to continue your interview practice</p>

        <form id="loginForm" novalidate>
          <div class="form-group">
            <label class="form-label" for="loginEmail">Email</label>
            <input
              class="form-input"
              type="email"
              id="loginEmail"
              name="email"
              autocomplete="email"
              placeholder="you@example.com"
              aria-describedby="loginEmailError"
            />
            <div class="field-error" id="loginEmailError" role="alert"></div>
          </div>

          <div class="form-group">
            <label class="form-label" for="loginPassword">Password</label>
            <div class="password-wrap">
              <input
                class="form-input has-toggle"
                type="password"
                id="loginPassword"
                name="password"
                autocomplete="current-password"
                placeholder="Your password"
                aria-describedby="loginPasswordError"
              />
              <button
                type="button"
                class="password-toggle"
                data-toggle-password="loginPassword"
                aria-label="Show password"
                aria-pressed="false"
              >${EYE_OPEN_SVG}</button>
            </div>
            <div class="field-error" id="loginPasswordError" role="alert"></div>
          </div>

          <div class="status-banner" id="loginStatusBanner" aria-live="polite"></div>
          <div class="error-banner" id="loginError" role="alert" aria-live="polite"></div>

          <button type="submit" class="btn-submit" id="loginBtn">
            <span class="btn-label">Sign In</span>
          </button>
        </form>

        <div class="modal-switch">
          Don't have an account?
          <button type="button" class="modal-switch-btn" data-switch-from="login" data-switch-to="signup">Create one</button>
        </div>
      </div>
    </div>

    <!-- SIGNUP MODAL -->
    <div class="modal-overlay" id="signupModal" role="dialog" aria-modal="true" aria-labelledby="signupModalTitle" aria-hidden="true">
      <div class="modal-box">
        <button type="button" class="modal-close" data-close-modal="signup" aria-label="Close modal">
          ${CLOSE_SVG}
        </button>
        <h2 class="modal-title" id="signupModalTitle">Create account</h2>
        <p class="modal-sub">Join developers practicing smarter with AI</p>

        <div class="selected-domain-pill" id="selectedDomainPill" hidden>
          <span>Starting track: <strong id="selectedDomainLabel"></strong></span>
          <button type="button" class="pill-clear-btn" id="clearDomainBtn" aria-label="Clear selected domain">Change</button>
        </div>

        <form id="signupForm" novalidate>
          <div class="form-group">
            <label class="form-label" for="signupName">Full Name</label>
            <input
              class="form-input"
              type="text"
              id="signupName"
              name="name"
              autocomplete="name"
              placeholder="Alex Rivera"
              aria-describedby="signupNameError"
            />
            <div class="field-error" id="signupNameError" role="alert"></div>
          </div>

          <div class="form-group">
            <label class="form-label" for="signupEmail">Email</label>
            <input
              class="form-input"
              type="email"
              id="signupEmail"
              name="email"
              autocomplete="email"
              placeholder="you@example.com"
              aria-describedby="signupEmailError"
            />
            <div class="field-error" id="signupEmailError" role="alert"></div>
          </div>

          <div class="form-group">
            <label class="form-label" for="signupPassword">Password</label>
            <div class="password-wrap">
              <input
                class="form-input has-toggle"
                type="password"
                id="signupPassword"
                name="password"
                autocomplete="new-password"
                placeholder="Min. 6 characters"
                aria-describedby="signupPasswordError"
              />
              <button
                type="button"
                class="password-toggle"
                data-toggle-password="signupPassword"
                aria-label="Show password"
                aria-pressed="false"
              >${EYE_OPEN_SVG}</button>
            </div>
            <div class="field-error" id="signupPasswordError" role="alert"></div>
          </div>

          <div class="form-group" id="signupDomainGroup">
            <label class="form-label" for="signupDomain">Practice Domain <span class="label-optional">(Optional)</span></label>
            <select class="form-input form-select" id="signupDomain" name="domain">
              ${buildDomainOptions()}
            </select>
          </div>

          <div class="status-banner" id="signupStatusBanner" aria-live="polite"></div>
          <div class="error-banner" id="signupError" role="alert" aria-live="polite"></div>

          <button type="submit" class="btn-submit" id="signupBtn">
            <span class="btn-label">Create Account</span>
          </button>
        </form>

        <div class="modal-switch">
          Already have an account?
          <button type="button" class="modal-switch-btn" data-switch-from="signup" data-switch-to="login">Sign in</button>
        </div>
      </div>
    </div>

    <!-- FOOTER INFO MODAL -->
    <div class="modal-overlay" id="infoModal" role="dialog" aria-modal="true" aria-labelledby="infoModalTitle" aria-hidden="true">
      <div class="modal-box">
        <button type="button" class="modal-close" data-close-modal="info" aria-label="Close modal">
          ${CLOSE_SVG}
        </button>
        <h2 class="modal-title" id="infoModalTitle"></h2>
        <p class="modal-sub" id="infoModalSub"></p>
        <div id="infoModalBody"></div>
      </div>
    </div>
  `;

  bindModalEvents(root);
  mounted = true;
}

function setPasswordVisibility(inputId, visible) {
  const input = document.getElementById(inputId);
  const toggleBtn = document.querySelector(`[data-toggle-password="${inputId}"]`);
  if (!input || !toggleBtn) return;

  input.type = visible ? 'text' : 'password';
  toggleBtn.setAttribute('aria-pressed', visible ? 'true' : 'false');
  toggleBtn.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  toggleBtn.innerHTML = visible ? EYE_OFF_SVG : EYE_OPEN_SVG;
}

function bindModalEvents(root) {
  // Close button clicks
  root.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  // Password visibility toggles
  root.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.togglePassword;
      const input = document.getElementById(targetId);
      if (!input) return;
      setPasswordVisibility(targetId, input.type === 'password');
    });
  });

  // Switch between login and signup
  root.querySelectorAll('[data-switch-from]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchModal(btn.dataset.switchFrom, btn.dataset.switchTo);
    });
  });

  // Overlay backdrop clicks
  root.querySelectorAll('.modal-overlay').forEach((overlay) => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay && activeModalType) {
        closeModal(activeModalType);
      }
    });
  });

  // Clear domain pill button
  const clearDomainBtn = document.getElementById('clearDomainBtn');
  const signupDomainSelect = document.getElementById('signupDomain');
  if (clearDomainBtn && signupDomainSelect) {
    clearDomainBtn.addEventListener('click', () => {
      setSelectedDomain('');
      signupDomainSelect.focus();
    });
    signupDomainSelect.addEventListener('change', (e) => {
      setSelectedDomain(e.target.value, { keepSelectVisible: true });
    });
  }

  // Clear individual field errors as user types (surgical DOM update, no re-renders)
  const fieldPairs = [
    ['loginEmail', 'loginEmailError', 'loginError'],
    ['loginPassword', 'loginPasswordError', 'loginError'],
    ['signupName', 'signupNameError', 'signupError'],
    ['signupEmail', 'signupEmailError', 'signupError'],
    ['signupPassword', 'signupPasswordError', 'signupError']
  ];

  fieldPairs.forEach(([inputId, fieldErrId, formErrId]) => {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('input', () => {
      clearFieldError(inputId, fieldErrId);
      hideFormError(formErrId);
    });
  });

  // Form submissions
  document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    handleLogin();
  });

  document.getElementById('signupForm').addEventListener('submit', (e) => {
    e.preventDefault();
    handleSignup();
  });

  // Global keyboard handler: Escape + Tab focus trap
  document.addEventListener('keydown', handleGlobalKeydown);
}

function handleGlobalKeydown(e) {
  if (!activeModalType) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    closeModal(activeModalType);
    return;
  }

  if (e.key === 'Tab') {
    const overlay = document.getElementById(`${activeModalType}Modal`);
    if (!overlay) return;
    const focusables = getFocusableElements(overlay);
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (e.shiftKey) {
      if (document.activeElement === first || !overlay.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !overlay.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }
}

function getFocusableElements(container) {
  const selectors = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  return Array.from(container.querySelectorAll(selectors)).filter(
    (el) => !el.hasAttribute('hidden') && el.offsetParent !== null
  );
}

function setSelectedDomain(domain, { keepSelectVisible = false } = {}) {
  selectedDomain = domain || '';
  const pill = document.getElementById('selectedDomainPill');
  const label = document.getElementById('selectedDomainLabel');
  const select = document.getElementById('signupDomain');
  const group = document.getElementById('signupDomainGroup');

  if (select) {
    select.value = selectedDomain;
  }

  if (pill && label && group) {
    if (selectedDomain && !keepSelectVisible) {
      label.textContent = selectedDomain;
      pill.hidden = false;
      group.hidden = true;
    } else {
      pill.hidden = true;
      group.hidden = false;
    }
  }
}

function setFieldError(inputId, errorId, message) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  if (input) input.setAttribute('aria-invalid', 'true');
  if (err) {
    err.textContent = message;
    err.classList.add('show');
  }
}

function clearFieldError(inputId, errorId) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  if (input) input.removeAttribute('aria-invalid');
  if (err) {
    err.textContent = '';
    err.classList.remove('show');
  }
}

function showFormError(errorId, message, retryFn = null) {
  const errEl = document.getElementById(errorId);
  if (!errEl) return;
  errEl.innerHTML = '';

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  errEl.appendChild(textSpan);

  if (typeof retryFn === 'function') {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'retry-inline-btn';
    retryBtn.textContent = 'Retry';
    retryBtn.addEventListener('click', () => retryFn());
    errEl.appendChild(retryBtn);
  }

  errEl.classList.add('show');
}

function hideFormError(errorId) {
  const errEl = document.getElementById(errorId);
  if (!errEl) return;
  errEl.innerHTML = '';
  errEl.classList.remove('show');
}

function showStatusBanner(bannerId, message) {
  const el = document.getElementById(bannerId);
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
}

function hideStatusBanner(bannerId) {
  const el = document.getElementById(bannerId);
  if (!el) return;
  el.textContent = '';
  el.classList.remove('show');
}

function setSubmitLoading(btnId, loading, idleText, loadingText) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = loading;
  btn.setAttribute('aria-busy', loading ? 'true' : 'false');
  btn.innerHTML = loading
    ? `${SPINNER_SVG}<span>${escapeHtml(loadingText)}</span>`
    : `<span class="btn-label">${escapeHtml(idleText)}</span>`;
}

function resetModalState(type) {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  isSubmitting = false;
  lastFailedAction = null;

  if (type === 'login') {
    const form = document.getElementById('loginForm');
    if (form) form.reset();
    setPasswordVisibility('loginPassword', false);
    clearFieldError('loginEmail', 'loginEmailError');
    clearFieldError('loginPassword', 'loginPasswordError');
    hideFormError('loginError');
    hideStatusBanner('loginStatusBanner');
    setSubmitLoading('loginBtn', false, 'Sign In', 'Signing in...');
  } else if (type === 'signup') {
    const form = document.getElementById('signupForm');
    if (form) form.reset();
    setPasswordVisibility('signupPassword', false);
    clearFieldError('signupName', 'signupNameError');
    clearFieldError('signupEmail', 'signupEmailError');
    clearFieldError('signupPassword', 'signupPasswordError');
    hideFormError('signupError');
    hideStatusBanner('signupStatusBanner');
    setSubmitLoading('signupBtn', false, 'Create Account', 'Creating account...');
    setSelectedDomain('');
  }
}

export function openModal(type, options = {}) {
  mountModals();

  if (activeModalType && activeModalType !== type) {
    const prevOverlay = document.getElementById(`${activeModalType}Modal`);
    if (prevOverlay) {
      prevOverlay.classList.remove('active');
      prevOverlay.setAttribute('aria-hidden', 'true');
    }
    resetModalState(activeModalType);
  }

  lastTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  resetModalState(type);

  if (type === 'signup' && options.domain) {
    setSelectedDomain(options.domain);
  }

  const overlay = document.getElementById(`${type}Modal`);
  if (!overlay) return;

  activeModalType = type;
  overlay.classList.add('active');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';

  requestAnimationFrame(() => {
    const firstInput = overlay.querySelector('input:not([disabled])') || getFocusableElements(overlay)[0];
    if (firstInput) firstInput.focus();
  });
}

export function openInfoModal(topic) {
  mountModals();
  const content = INFO_CONTENT[topic];
  if (!content) return;

  if (activeModalType && activeModalType !== 'info') {
    const prev = document.getElementById(`${activeModalType}Modal`);
    if (prev) {
      prev.classList.remove('active');
      prev.setAttribute('aria-hidden', 'true');
    }
    resetModalState(activeModalType);
  }

  lastTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.getElementById('infoModalTitle').textContent = content.title;
  document.getElementById('infoModalSub').textContent = content.sub;
  document.getElementById('infoModalBody').innerHTML = content.body;

  const overlay = document.getElementById('infoModal');
  activeModalType = 'info';
  overlay.classList.add('active');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';

  requestAnimationFrame(() => {
    const closeBtn = overlay.querySelector('.modal-close');
    if (closeBtn) closeBtn.focus();
  });
}

export function closeModal(type = activeModalType) {
  if (!type) return;
  const overlay = document.getElementById(`${type}Modal`);
  if (overlay) {
    overlay.classList.remove('active');
    overlay.setAttribute('aria-hidden', 'true');
  }

  resetModalState(type);
  activeModalType = null;
  document.body.style.overflow = '';

  if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
    lastTriggerEl.focus();
    lastTriggerEl = null;
  }
}

export function switchModal(from, to) {
  const fromOverlay = document.getElementById(`${from}Modal`);
  if (fromOverlay) {
    fromOverlay.classList.remove('active');
    fromOverlay.setAttribute('aria-hidden', 'true');
  }
  resetModalState(from);

  const toOverlay = document.getElementById(`${to}Modal`);
  if (!toOverlay) return;
  resetModalState(to);

  activeModalType = to;
  toOverlay.classList.add('active');
  toOverlay.setAttribute('aria-hidden', 'false');

  requestAnimationFrame(() => {
    const firstInput = toOverlay.querySelector('input:not([disabled])');
    if (firstInput) firstInput.focus();
  });
}

async function handleLogin() {
  if (isSubmitting) return;

  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  clearFieldError('loginEmail', 'loginEmailError');
  clearFieldError('loginPassword', 'loginPasswordError');
  hideFormError('loginError');
  hideStatusBanner('loginStatusBanner');

  let hasError = false;
  if (!email) {
    setFieldError('loginEmail', 'loginEmailError', 'Email address is required');
    hasError = true;
  } else if (!EMAIL_REGEX.test(email)) {
    setFieldError('loginEmail', 'loginEmailError', 'Please enter a valid email address');
    hasError = true;
  }

  if (!password) {
    setFieldError('loginPassword', 'loginPasswordError', 'Password is required');
    hasError = true;
  }

  if (hasError) return;

  isSubmitting = true;
  activeAbortController = new AbortController();
  setSubmitLoading('loginBtn', true, 'Sign In', 'Signing in...');

  try {
    const data = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      signal: activeAbortController.signal,
      onSlowRequest: () => {
        showStatusBanner(
          'loginStatusBanner',
          'Waking up server — first response may take a few seconds...'
        );
      }
    });

    Auth.setToken(data.token);
    Auth.setUser(data.user);
    showToast('Welcome back! Redirecting...', 'success');
    setTimeout(() => {
      window.location.href = 'dashboard.html';
    }, 650);
  } catch (error) {
    if (error.name === 'AbortError' && !error.isTimeout) return;
    hideStatusBanner('loginStatusBanner');
    lastFailedAction = handleLogin;
    showFormError('loginError', error.message, error.isRetryable ? lastFailedAction : null);
    setSubmitLoading('loginBtn', false, 'Sign In', 'Signing in...');
    isSubmitting = false;
  }
}

async function handleSignup() {
  if (isSubmitting) return;

  const name = document.getElementById('signupName').value.trim();
  const email = document.getElementById('signupEmail').value.trim();
  const password = document.getElementById('signupPassword').value;
  const domain = selectedDomain || document.getElementById('signupDomain')?.value || '';

  clearFieldError('signupName', 'signupNameError');
  clearFieldError('signupEmail', 'signupEmailError');
  clearFieldError('signupPassword', 'signupPasswordError');
  hideFormError('signupError');
  hideStatusBanner('signupStatusBanner');

  let hasError = false;
  if (!name) {
    setFieldError('signupName', 'signupNameError', 'Full name is required');
    hasError = true;
  } else if (name.length < 2) {
    setFieldError('signupName', 'signupNameError', 'Name must be at least 2 characters');
    hasError = true;
  }

  if (!email) {
    setFieldError('signupEmail', 'signupEmailError', 'Email address is required');
    hasError = true;
  } else if (!EMAIL_REGEX.test(email)) {
    setFieldError('signupEmail', 'signupEmailError', 'Please enter a valid email address');
    hasError = true;
  }

  if (!password) {
    setFieldError('signupPassword', 'signupPasswordError', 'Password is required');
    hasError = true;
  } else if (password.length < 6) {
    setFieldError('signupPassword', 'signupPasswordError', 'Password must be at least 6 characters');
    hasError = true;
  }

  if (hasError) return;

  isSubmitting = true;
  activeAbortController = new AbortController();
  setSubmitLoading('signupBtn', true, 'Create Account', 'Creating account...');

  try {
    const data = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
      signal: activeAbortController.signal,
      onSlowRequest: () => {
        showStatusBanner(
          'signupStatusBanner',
          'Waking up server — first response may take a few seconds...'
        );
      }
    });

    Auth.setToken(data.token);
    Auth.setUser(data.user);
    if (domain) {
      Auth.setPreferredDomain(domain);
    }
    showToast('Account created! Welcome to IntelliqAI!', 'success');
    setTimeout(() => {
      window.location.href = 'dashboard.html';
    }, 650);
  } catch (error) {
    if (error.name === 'AbortError' && !error.isTimeout) return;
    hideStatusBanner('signupStatusBanner');
    lastFailedAction = handleSignup;
    showFormError('signupError', error.message, error.isRetryable ? lastFailedAction : null);
    setSubmitLoading('signupBtn', false, 'Create Account', 'Creating account...');
    isSubmitting = false;
  }
}
