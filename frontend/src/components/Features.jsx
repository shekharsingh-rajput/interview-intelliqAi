import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FEATURES_DATA } from '../data/landingData';

gsap.registerPlugin(ScrollTrigger);

const FEATURE_ICONS = {
  'dynamic-questions': (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2a4 4 0 0 1 4 4v2h2a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2V6a4 4 0 0 1 4-4z" />
      <circle cx="9" cy="13" r="1" />
      <circle cx="15" cy="13" r="1" />
      <path d="M9 17h6" />
    </svg>
  ),
  'instant-feedback': (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  ),
  'camera-practice': (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M23 7l-7 5 7 5V7z" />
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
    </svg>
  ),
  'performance-analytics': (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
  )
};

const TONE_BADGE = {
  clay: 'bg-clay/15 text-clay',
  moss: 'bg-moss/15 text-moss',
  ochre: 'bg-ochre/20 text-[#7E5713]',
  dusk: 'bg-dusk/15 text-dusk'
};

export default function Features() {
  const sectionRef = useRef(null);
  const underlineRef = useRef(null);

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        if (underlineRef.current) {
          gsap.fromTo(
            underlineRef.current,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: sectionRef.current,
                start: 'top 80%',
                end: 'top 35%',
                scrub: 0.6
              }
            }
          );
        }

        const cards = sectionRef.current?.querySelectorAll('[data-feature-card]');
        if (cards?.length) {
          gsap.fromTo(
            cards,
            { y: 28, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.7,
              stagger: 0.12,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: sectionRef.current,
                start: 'top 76%',
                once: true
              }
            }
          );
        }
      }, sectionRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      id="features"
      ref={sectionRef}
      aria-labelledby="features-heading"
      className="mx-auto w-full max-w-[1680px] px-4 py-16 sm:px-6 md:py-24 lg:px-10 xl:px-14"
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2
          id="features-heading"
          className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-5xl"
        >
          Everything You Need to{' '}
          <span className="relative inline-block italic text-clay">
            Succeed
            <span
              ref={underlineRef}
              aria-hidden="true"
              className="absolute -bottom-1 left-0 right-0 h-[3px] origin-left rounded-full bg-clay"
              style={{ transform: 'scaleX(0)' }}
            />
          </span>
        </h2>

        <p className="mt-4 text-base text-ink-soft sm:text-lg">
          Comprehensive interview preparation powered by cutting-edge AI
        </p>
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:gap-6">
        {FEATURES_DATA.map((feature) => (
          <article
            key={feature.id}
            data-feature-card
            className="glass-panel flex flex-col justify-between p-6 transition-transform duration-300 hover:-translate-y-1 sm:p-8"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <div
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/50 ${
                    TONE_BADGE[feature.tone] || 'bg-clay/15 text-clay'
                  }`}
                >
                  {FEATURE_ICONS[feature.id]}
                </div>
                <span className="rounded-full border border-ink/10 bg-paper/70 px-3 py-1 text-xs font-semibold text-ink-soft">
                  {feature.tag}
                </span>
              </div>

              <h3 className="mt-5 font-display text-xl font-semibold text-ink sm:text-2xl">
                {feature.title}
              </h3>

              <p className="mt-2.5 text-[15px] leading-relaxed text-ink-soft sm:text-base">
                {feature.description}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
