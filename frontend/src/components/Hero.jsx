import { useEffect, useRef } from 'react';
import gsap from 'gsap';

const HEADLINE_WORDS = ['Master', 'Every', 'Technical', 'Interview'];

export default function Hero({ onOpenAuth }) {
  const sectionRef = useRef(null);
  const cardRef = useRef(null);

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const words = sectionRef.current?.querySelectorAll('.word-inner');
        const fades = sectionRef.current?.querySelectorAll('[data-hero-fade]');

        if (words?.length) {
          gsap.fromTo(
            words,
            { yPercent: 110, opacity: 0 },
            {
              yPercent: 0,
              opacity: 1,
              duration: 0.8,
              stagger: 0.08,
              ease: 'power3.out'
            }
          );
        }

        if (fades?.length) {
          gsap.fromTo(
            fades,
            { y: 18, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.7,
              stagger: 0.1,
              delay: 0.2,
              ease: 'power2.out'
            }
          );
        }
      }, sectionRef);

      return () => ctx.revert();
    });

    // Cursor 3D tilt on pointer devices only (disabled on touch & reduced motion)
    const card = cardRef.current;
    const canTilt =
      card &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!canTilt) return () => mm.revert();

    const rotX = gsap.quickTo(card, 'rotationX', { duration: 0.45, ease: 'power3.out' });
    const rotY = gsap.quickTo(card, 'rotationY', { duration: 0.45, ease: 'power3.out' });

    const onMove = (e) => {
      const rect = card.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      rotY(nx * 9);
      rotX(-ny * 9);
    };

    const onLeave = () => {
      rotX(0);
      rotY(0);
    };

    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerleave', onLeave);

    return () => {
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerleave', onLeave);
      mm.revert();
    };
  }, []);

  return (
    <section
      id="top"
      ref={sectionRef}
      aria-labelledby="hero-heading"
      className="mx-auto max-w-6xl px-4 pt-14 pb-16 sm:px-6 md:pt-20 md:pb-24 lg:px-8"
    >
      <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Left Copy Column */}
        <div className="lg:col-span-7">
          <div
            data-hero-fade
            className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-ink/15 bg-white/35 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-ink-soft"
          >
            <span className="h-2 w-2 rounded-full bg-clay" aria-hidden="true" />
            <span>AI-Powered Technical Mock Interviews</span>
          </div>

          <h1
            id="hero-heading"
            className="font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl lg:text-[4.35rem]"
          >
            {HEADLINE_WORDS.map((word, idx) => (
              <span key={word} className="word-mask mr-[0.26em]">
                <span
                  className={`word-inner ${
                    idx >= 2 ? 'italic text-clay' : ''
                  }`}
                >
                  {word}
                </span>
              </span>
            ))}
          </h1>

          <p
            data-hero-fade
            className="mt-6 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg"
          >
            Domain-tailored AI interviews across 20+ engineering tracks and 4 difficulty
            levels. Practice with real-time feedback, webcam simulation, and detailed
            progress tracking.
          </p>

          <div data-hero-fade className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="inline-flex items-center gap-2.5 rounded-full bg-clay px-7 py-3.5 text-base font-semibold text-white shadow-warm transition-transform hover:-translate-y-0.5 hover:bg-[#9E4930]"
            >
              <span>Start Practicing Free</span>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="inline-flex items-center rounded-full border border-ink/20 bg-white/35 px-7 py-3.5 text-base font-semibold text-ink transition-colors hover:border-clay/60 hover:bg-white/55"
            >
              Sign In
            </button>
          </div>
        </div>

        {/* Right Tactile Glass Preview Card */}
        <div
          data-hero-fade
          className="lg:col-span-5"
          style={{ perspective: '1000px' }}
        >
          <div
            ref={cardRef}
            className="glass-panel p-6 sm:p-7"
            style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-ink/10 pb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-moss" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                  Live Session Preview
                </span>
              </div>
              <span className="rounded-full bg-linen/90 px-3 py-1 text-xs font-semibold text-ink">
                System Design · Advanced
              </span>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-clay">
                Question 02 / 05
              </p>
              <p className="mt-2 font-display text-lg font-medium leading-snug text-ink sm:text-xl">
                How would you design a distributed rate limiter that remains accurate
                across regional edge POPs?
              </p>
            </div>

            <div className="mt-5 rounded-2xl border border-ink/10 bg-paper/75 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-ink-soft">
                <span>AI Rubric Evaluation</span>
                <span className="text-moss">Real-time Feedback</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-moss/15 px-3 py-1 text-xs font-semibold text-moss">
                  Strength: Token Bucket Trade-offs
                </span>
                <span className="rounded-full bg-ochre/20 px-3 py-1 text-xs font-semibold text-ink">
                  Tip: Address Clock Skew
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between text-xs font-medium text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M23 7l-7 5 7 5V7z" />
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                </svg>
                Local Webcam Simulation
              </span>
              <span className="font-semibold text-ink">Score: 8.8 / 10</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
