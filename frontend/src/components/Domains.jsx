import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TECH_DOMAINS } from '../data/landingData';

gsap.registerPlugin(ScrollTrigger);

export default function Domains({ onSelectDomain }) {
  const sectionRef = useRef(null);

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const cards = sectionRef.current?.querySelectorAll('[data-domain-card]');
        if (cards?.length) {
          gsap.fromTo(
            cards,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              stagger: 0.035,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: sectionRef.current,
                start: 'top 82%',
                end: 'top 25%',
                scrub: 0.55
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
      id="domains"
      ref={sectionRef}
      aria-labelledby="domains-heading"
      className="mx-auto w-full max-w-[1680px] px-4 pt-8 pb-20 sm:px-6 md:pt-12 md:pb-28 lg:px-10 xl:px-14"
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2
          id="domains-heading"
          className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-5xl"
        >
          20+ Tech Domains
        </h2>
        <p className="mt-4 text-base text-ink-soft sm:text-lg">
          Pick any domain below to start practicing with tailored questions
        </p>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 sm:gap-4">
        {TECH_DOMAINS.map((domain) => (
          <button
            key={domain.name}
            type="button"
            data-domain-card
            onClick={() => onSelectDomain(domain.name)}
            aria-label={`Start practicing ${domain.name} interview`}
            className="glass-panel domain-glass-card group flex flex-col items-start justify-between rounded-[20px] p-4 text-left"
          >
            <span className="font-display text-base font-semibold text-ink group-hover:text-clay sm:text-[17px]">
              {domain.name}
            </span>
            <span className="mt-1.5 text-xs font-medium text-ink-soft">
              {domain.track}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
