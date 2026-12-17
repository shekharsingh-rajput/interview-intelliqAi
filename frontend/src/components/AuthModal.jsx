import { useEffect, useRef, useState } from 'react';
import { TECH_DOMAINS } from '../data/landingData';
import { Auth, apiRequest, getDashboardUrl } from '../utils/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_REGEX = /^\d{6}$/;

export default function AuthModal({
  mode,
  initialDomain = '',
  onClose,
  onSwitchMode
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [forgotStep, setForgotStep] = useState('request'); // 'request' | 'verify'
  const [resendCooldown, setResendCooldown] = useState(0);

  const [domain, setDomain] = useState(initialDomain);
  const [showDomainSelect, setShowDomainSelect] = useState(!initialDomain);
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [canRetry, setCanRetry] = useState(false);
  const [slowNotice, setSlowNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const dialogRef = useRef(null);
  const firstInputRef = useRef(null);
  const abortRef = useRef(null);
  const preserveNoticeRef = useRef(false);

  // Reset all state cleanly whenever mode or initialDomain changes
  useEffect(() => {
    abortRef.current?.abort();
    setName('');
    if (!preserveNoticeRef.current) {
      setEmail('');
      setSuccessNotice('');
    }
    preserveNoticeRef.current = false;

    setPassword('');
    setOtp('');
    setForgotStep('request');
    setResendCooldown(0);
    setDomain(mode === 'signup' ? initialDomain : '');
    setShowDomainSelect(mode === 'signup' ? !initialDomain : false);
    setShowPassword(false);
    setFieldErrors({});
    setFormError('');
    setCanRetry(false);
    setSlowNotice('');
    setSubmitting(false);

    requestAnimationFrame(() => {
      firstInputRef.current?.focus();
    });
  }, [mode, initialDomain]);

  // Resend OTP cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  // Escape key & Tab focus trap
  useEffect(() => {
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        abortRef.current?.abort();
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]'
          )
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      abortRef.current?.abort();
    };
  }, [onClose]);

  const clearErrorFor = (key) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
    if (formError) {
      setFormError('');
      setCanRetry(false);
    }
  };

  const handleSendResetOtp = async (isResend = false) => {
    const trimmedEmail = email.trim();
    const nextErrors = {};

    if (!trimmedEmail) nextErrors.email = 'Email address is required';
    else if (!EMAIL_REGEX.test(trimmedEmail)) nextErrors.email = 'Please enter a valid email address';

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setFormError('');
    setSuccessNotice('');
    setCanRetry(false);
    setSlowNotice('');
    setSubmitting(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: trimmedEmail }),
        signal: controller.signal,
        onSlowRequest: () => {
          setSlowNotice('Sending OTP email — waking up server...');
        }
      });

      setSlowNotice('');
      setSubmitting(false);
      setForgotStep('verify');
      setResendCooldown(60);
      setSuccessNotice(
        isResend
          ? `A fresh 6-digit OTP was sent to ${trimmedEmail}.`
          : data.message || `Check ${trimmedEmail} for your 6-digit OTP.`
      );
    } catch (err) {
      if (err.name === 'AbortError' && !err.isTimeout) return;
      setSlowNotice('');
      setFormError(err.message);
      setCanRetry(Boolean(err.isRetryable));
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    const trimmedEmail = email.trim();
    const trimmedOtp = otp.trim();
    const nextErrors = {};

    if (!OTP_REGEX.test(trimmedOtp)) {
      nextErrors.otp = 'Enter the 6-digit OTP sent to your email';
    }
    if (!password) {
      nextErrors.password = 'New password is required';
    } else if (password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setFormError('');
    setSuccessNotice('');
    setCanRetry(false);
    setSlowNotice('');
    setSubmitting(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: trimmedEmail, otp: trimmedOtp, password }),
        signal: controller.signal,
        onSlowRequest: () => {
          setSlowNotice('Updating password — hang tight...');
        }
      });

      preserveNoticeRef.current = true;
      setSuccessNotice(data.message || 'Password reset successful. Sign in with your new password.');
      onSwitchMode('login');
    } catch (err) {
      if (err.name === 'AbortError' && !err.isTimeout) return;
      setSlowNotice('');
      setFormError(err.message);
      setCanRetry(Boolean(err.isRetryable));
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (submitting) return;

    if (mode === 'forgot') {
      if (forgotStep === 'request') {
        await handleSendResetOtp(false);
      } else {
        await handleResetPassword();
      }
      return;
    }

    const nextErrors = {};
    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (mode === 'signup') {
      if (!trimmedName) nextErrors.name = 'Full name is required';
      else if (trimmedName.length < 2) nextErrors.name = 'Name must be at least 2 characters';
    }

    if (!trimmedEmail) nextErrors.email = 'Email address is required';
    else if (!EMAIL_REGEX.test(trimmedEmail)) nextErrors.email = 'Please enter a valid email address';

    if (!password) nextErrors.password = 'Password is required';
    else if (mode === 'signup' && password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setFormError('');
    setSuccessNotice('');
    setCanRetry(false);
    setSlowNotice('');
    setSubmitting(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email: trimmedEmail, password }
          : { name: trimmedName, email: trimmedEmail, password };

      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
        signal: controller.signal,
        onSlowRequest: () => {
          setSlowNotice('Waking up server — first response may take a few seconds...');
        }
      });

      Auth.setToken(data.token);
      Auth.setUser(data.user);
      if (mode === 'signup' && domain) {
        Auth.setPreferredDomain(domain);
      }
      window.location.href = getDashboardUrl();
    } catch (err) {
      if (err.name === 'AbortError' && !err.isTimeout) return;
      setSlowNotice('');
      setFormError(err.message);
      setCanRetry(Boolean(err.isRetryable));
      setSubmitting(false);
    }
  };

  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';

  const modalTitle = isSignup
    ? 'Create account'
    : isForgot
    ? forgotStep === 'request'
      ? 'Reset password'
      : 'Enter reset OTP'
    : 'Welcome back';

  const modalSub = isSignup
    ? 'Join developers practicing smarter with AI'
    : isForgot
    ? forgotStep === 'request'
      ? 'Enter your account email and we will send a 6-digit OTP'
      : `Enter the 6-digit code sent to ${email.trim()}`
    : 'Sign in to continue your interview practice';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          abortRef.current?.abort();
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        className="relative max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-[24px] border border-white/60 bg-paper p-7 shadow-warm sm:p-8"
      >
        <button
          type="button"
          onClick={() => {
            abortRef.current?.abort();
            onClose();
          }}
          aria-label="Close modal"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-linen hover:text-ink"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <h2 id="auth-modal-title" className="pr-8 font-display text-2xl font-semibold text-ink sm:text-[1.7rem]">
          {modalTitle}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">{modalSub}</p>

        {isSignup && domain && !showDomainSelect && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-clay/35 bg-clay/10 px-3.5 py-2.5 text-sm text-ink">
            <span>
              Starting track: <strong className="text-clay">{domain}</strong>
            </span>
            <button
              type="button"
              onClick={() => setShowDomainSelect(true)}
              className="rounded-lg border border-ink/15 bg-paper px-2.5 py-1 text-xs font-semibold text-ink hover:border-clay"
            >
              Change
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {isSignup && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Full Name
              </label>
              <input
                ref={firstInputRef}
                id="auth-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearErrorFor('name');
                }}
                placeholder="Full name"
                aria-invalid={Boolean(fieldErrors.name)}
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white/75 px-3.5 py-2.5 text-ink placeholder:text-ink-soft/60 focus:border-clay focus:outline-none"
              />
              {fieldErrors.name && (
                <p role="alert" className="mt-1 text-xs font-semibold text-clay">
                  {fieldErrors.name}
                </p>
              )}
            </div>
          )}

          {(!isForgot || forgotStep === 'request') && (
            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Email
              </label>
              <input
                ref={!isSignup ? firstInputRef : undefined}
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearErrorFor('email');
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white/75 px-3.5 py-2.5 text-ink placeholder:text-ink-soft/60 focus:border-clay focus:outline-none"
              />
              {fieldErrors.email && (
                <p role="alert" className="mt-1 text-xs font-semibold text-clay">
                  {fieldErrors.email}
                </p>
              )}
            </div>
          )}

          {isForgot && forgotStep === 'verify' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="auth-otp" className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                  6-Digit OTP
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setForgotStep('request');
                    setOtp('');
                    setPassword('');
                    setFieldErrors({});
                    setFormError('');
                    setSuccessNotice('');
                  }}
                  className="text-xs font-semibold text-clay underline underline-offset-4 hover:text-ink"
                >
                  Change email
                </button>
              </div>
              <input
                ref={firstInputRef}
                id="auth-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  clearErrorFor('otp');
                }}
                placeholder="000000"
                aria-invalid={Boolean(fieldErrors.otp)}
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white/75 px-3.5 py-2.5 text-center font-display text-lg font-semibold tracking-[0.45em] text-ink placeholder:tracking-[0.35em] placeholder:text-ink-soft/50 focus:border-clay focus:outline-none"
              />
              {fieldErrors.otp && (
                <p role="alert" className="mt-1 text-xs font-semibold text-clay">
                  {fieldErrors.otp}
                </p>
              )}
            </div>
          )}

          {(!isForgot || forgotStep === 'verify') && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="auth-password" className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                  {isForgot ? 'New Password' : 'Password'}
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => onSwitchMode('forgot')}
                    className="text-xs font-semibold text-clay underline underline-offset-4 hover:text-ink"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative mt-1.5">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup || isForgot ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    clearErrorFor('password');
                  }}
                  placeholder={isSignup || isForgot ? 'Min. 6 characters' : 'Your password'}
                  aria-invalid={Boolean(fieldErrors.password)}
                  className="w-full rounded-xl border border-ink/15 bg-white/75 py-2.5 pr-11 pl-3.5 text-ink placeholder:text-ink-soft/60 focus:border-clay focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-soft hover:bg-linen hover:text-ink"
                >
                  {showPassword ? (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p role="alert" className="mt-1 text-xs font-semibold text-clay">
                  {fieldErrors.password}
                </p>
              )}
            </div>
          )}

          {isSignup && showDomainSelect && (
            <div>
              <label htmlFor="auth-domain" className="block text-xs font-semibold uppercase tracking-wider text-ink-soft">
                Practice Domain <span className="font-normal normal-case">(Optional)</span>
              </label>
              <select
                id="auth-domain"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-ink/15 bg-white/75 px-3.5 py-2.5 text-ink focus:border-clay focus:outline-none"
              >
                <option value="">Choose a domain later on dashboard</option>
                {TECH_DOMAINS.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {successNotice && (
            <div role="status" className="rounded-xl border border-moss/40 bg-moss/15 px-3.5 py-2.5 text-xs font-semibold text-ink">
              {successNotice}
            </div>
          )}

          {slowNotice && (
            <div aria-live="polite" className="rounded-xl border border-ochre/40 bg-ochre/15 px-3.5 py-2.5 text-xs font-medium text-ink">
              {slowNotice}
            </div>
          )}

          {formError && (
            <div role="alert" className="flex items-center justify-between gap-2 rounded-xl border border-clay/45 bg-clay/10 px-3.5 py-2.5 text-xs font-semibold text-clay">
              <span>{formError}</span>
              {canRetry && (
                <button
                  type="button"
                  onClick={() => handleSubmit()}
                  className="shrink-0 rounded-lg border border-clay/50 bg-paper px-2.5 py-1 text-xs font-semibold text-clay hover:bg-clay hover:text-white"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-clay py-3 text-base font-semibold text-white shadow-sm transition-colors hover:bg-[#9E4930] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {submitting && (
              <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.3" strokeWidth="3" />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            )}
            <span>
              {submitting
                ? isSignup
                  ? 'Creating account...'
                  : isForgot
                  ? forgotStep === 'request'
                    ? 'Sending OTP...'
                    : 'Resetting password...'
                  : 'Signing in...'
                : isSignup
                ? 'Create Account'
                : isForgot
                ? forgotStep === 'request'
                  ? 'Send Reset OTP'
                  : 'Reset Password'
                : 'Sign In'}
            </span>
          </button>

          {isForgot && forgotStep === 'verify' && (
            <div className="text-center">
              <button
                type="button"
                disabled={resendCooldown > 0 || submitting}
                onClick={() => handleSendResetOtp(true)}
                className="text-xs font-semibold text-clay underline underline-offset-4 hover:text-ink disabled:cursor-not-allowed disabled:text-ink-soft disabled:no-underline"
              >
                {resendCooldown > 0
                  ? `Resend OTP in ${resendCooldown}s`
                  : 'Resend OTP'}
              </button>
            </div>
          )}
        </form>

        <p className="mt-5 text-center text-sm text-ink-soft">
          {isForgot ? (
            <>
              Remembered your password?{' '}
              <button
                type="button"
                onClick={() => onSwitchMode('login')}
                className="font-semibold text-clay underline underline-offset-4 hover:text-ink"
              >
                Back to Sign in
              </button>
            </>
          ) : (
            <>
              {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button
                type="button"
                onClick={() => onSwitchMode(isSignup ? 'login' : 'signup')}
                className="font-semibold text-clay underline underline-offset-4 hover:text-ink"
              >
                {isSignup ? 'Sign in' : 'Create one'}
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
