import { useEffect, useRef } from 'react';

const TOPICS = {
  privacy: {
    title: 'Privacy Policy',
    sub: 'How IntelliqAI handles your account and practice data',
    items: [
      {
        label: 'Account & Session Data',
        text: 'We store only the name, email address, and encrypted password hash needed to authenticate your account and persist your interview history.'
      },
      {
        label: 'Camera Practice',
        text: 'Optional webcam simulation runs locally in your browser via WebRTC. IntelliqAI does not record, store, or transmit video or audio streams.'
      },
      {
        label: 'AI Evaluation',
        text: 'Typed interview responses are sent securely for real-time rubric scoring and stored in your private dashboard.'
      }
    ]
  },
  terms: {
    title: 'Terms of Service',
    sub: 'Guidelines for using IntelliqAI',
    items: [
      {
        label: 'Intended Use',
        text: 'IntelliqAI is a technical interview practice platform intended for personal preparation and skill growth.'
      },
      {
        label: 'Fair Usage',
        text: 'Automated scraping or abusive request bursts are rate-limited to keep AI evaluations fast for everyone.'
      },
      {
        label: 'Study Guidance',
        text: 'AI-generated questions and feedback support practice; verify critical production decisions against official docs.'
      }
    ]
  },
  contact: {
    title: 'Contact Us',
    sub: 'Questions, feedback, or domain requests',
    items: [
      {
        label: 'BangGang Engineering',
        text: 'Have a domain request or bug report? Open an issue or reach out through the repository.'
      },
      {
        label: 'GitHub Repository',
        text: 'https://github.com/shekharsingh-rajput/interview-intelliqAi',
        isLink: true
      }
    ]
  }
};

export default function InfoModal({ topic, onClose }) {
  const closeBtnRef = useRef(null);
  const content = TOPICS[topic];

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  if (!content) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-[24px] border border-white/60 bg-paper p-7 shadow-warm sm:p-8">
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-linen hover:text-ink"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        <h2 id="info-modal-title" className="pr-8 font-display text-2xl font-semibold text-ink">
          {content.title}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">{content.sub}</p>

        <div className="mt-5 space-y-4 text-sm leading-relaxed text-ink-soft">
          {content.items.map((item) => (
            <div key={item.label}>
              <p className="font-semibold text-ink">{item.label}</p>
              {item.isLink ? (
                <a
                  href={item.text}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all font-medium text-clay underline underline-offset-4"
                >
                  {item.text}
                </a>
              ) : (
                <p>{item.text}</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
