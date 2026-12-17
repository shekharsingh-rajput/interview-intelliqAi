import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function OrganicBlobs() {
  const containerRef = useRef(null);

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add(
      '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
      () => {
        const blobs = containerRef.current?.querySelectorAll('[data-speed]');
        if (!blobs?.length) return;

        blobs.forEach((blob) => {
          const speed = Number(blob.dataset.speed || 20);
          gsap.to(blob, {
            yPercent: speed,
            ease: 'none',
            scrollTrigger: {
              trigger: document.documentElement,
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.8
            }
          });
        });
      }
    );

    return () => mm.revert();
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none"
    >
      {/* Clay ceramic pigment blob (top-left) */}
      <div
        data-speed="-18"
        className="absolute -top-28 -left-24 h-[340px] w-[340px] md:h-[520px] md:w-[520px] opacity-40"
        style={{
          background: 'radial-gradient(circle at 40% 40%, #B5573B 0%, rgba(181, 87, 59, 0.22) 55%, transparent 75%)',
          borderRadius: '44% 56% 62% 38% / 48% 36% 64% 52%',
          filter: 'blur(52px)',
          willChange: 'transform'
        }}
      />

      {/* Ochre warm sunlight pigment blob (mid-right) */}
      <div
        data-speed="26"
        className="absolute top-[22%] -right-24 h-[320px] w-[320px] md:h-[500px] md:w-[500px] opacity-45"
        style={{
          background: 'radial-gradient(circle at 55% 45%, #C9963F 0%, rgba(201, 150, 63, 0.2) 55%, transparent 75%)',
          borderRadius: '58% 42% 36% 64% / 42% 58% 42% 58%',
          filter: 'blur(56px)',
          willChange: 'transform'
        }}
      />

      {/* Moss earth pigment blob (bottom-left, hidden on small mobile to limit blur layers) */}
      <div
        data-speed="-24"
        className="hidden md:block absolute bottom-[8%] left-[12%] h-[460px] w-[460px] opacity-35"
        style={{
          background: 'radial-gradient(circle at 50% 50%, #5F6E4F 0%, rgba(95, 110, 79, 0.2) 55%, transparent 75%)',
          borderRadius: '62% 38% 48% 52% / 56% 44% 56% 44%',
          filter: 'blur(60px)',
          willChange: 'transform'
        }}
      />
    </div>
  );
}
