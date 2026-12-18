import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { STATS_DATA } from '../data/landingData';

gsap.registerPlugin(ScrollTrigger);

const TONE_CLASSES = {
  clay: 'text-clay',
  moss: 'text-moss',
  ochre: 'text-[#8F651A]',
  dusk: 'text-dusk'
};

export default function Stats() {
  const sectionRef = useRef(null);

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const tiles = sectionRef.current?.querySelectorAll('[data-stat-tile]');
        if (tiles?.length) {
          gsap.fromTo(
            tiles,
            { y: 20, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.65,
              stagger: 0.08,
              ease: 'power2.out',
              scrollTrigger: {
                trigger: sectionRef.current,
                start: 'top 85%',
                once: true
              }
            }
          );
        }

        const counters = sectionRef.current?.querySelectorAll('[data-count-target]');
        counters?.forEach((el) => {
          const target = Number(el.dataset.countTarget);
          const suffix = el.dataset.countSuffix || '';
          const state = { val: 0 };

          gsap.to(state, {
            val: target,
            duration: 1.2,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 85%',
              once: true
            },
            onUpdate: () => {
              el.textContent = `${Math.round(state.val)}${suffix}`;
            }
          });
        });
      }, sectionRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Platform highlights"
      className="mx-auto w-full max-w-[1680px] px-4 pb-16 sm:px-6 md:pb-24 lg:px-10 xl:px-14"
    >
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-5">
        {STATS_DATA.map((item) => (
          <div
            key={item.id}
            data-stat-tile
            className="glass-panel p-5 text-center sm:p-6"
          >
            <div
              className={`font-display text-3xl font-semibold tracking-tight sm:text-4xl ${
                TONE_CLASSES[item.tone] || 'text-ink'
              }`}
            >
              {typeof item.target === 'number' ? (
                <span
                  data-count-target={item.target}
                  data-count-suffix={item.suffix}
                >
                  {item.target}
                  {item.suffix}
                </span>
              ) : (
                <span>{item.display}</span>
              )}
            </div>
            <p className="mt-1.5 text-sm font-medium text-ink-soft sm:text-[15px]">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
