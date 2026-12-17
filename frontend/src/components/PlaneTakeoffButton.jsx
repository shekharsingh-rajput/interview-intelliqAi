import { useEffect, useRef } from 'react';
import gsap from 'gsap';

export default function PlaneTakeoffButton({
  children,
  className = '',
  onClick,
  ...rest
}) {
  const btnRef = useRef(null);
  const planeRef = useRef(null);
  const tlRef = useRef(null);

  useEffect(() => {
    return () => {
      tlRef.current?.kill();
    };
  }, []);

  const triggerTakeoff = (e) => {
    if (e?.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const btn = btnRef.current;
    const plane = planeRef.current;
    if (!btn || !plane) return;

    const width = btn.offsetWidth || 160;

    tlRef.current?.kill();
    tlRef.current = gsap
      .timeline()
      .fromTo(
        plane,
        { x: -14, y: 12, rotation: 8, scale: 0.78, opacity: 0 },
        {
          x: width * 0.38,
          y: 2,
          rotation: -6,
          scale: 1,
          opacity: 1,
          duration: 0.28,
          ease: 'power1.in'
        }
      )
      .to(plane, {
        x: width + 28,
        y: -36,
        rotation: -24,
        scale: 1.08,
        opacity: 0,
        duration: 0.56,
        ease: 'power2.out'
      });
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={onClick}
      onPointerEnter={triggerTakeoff}
      className={`relative overflow-visible ${className}`}
      {...rest}
    >
      {children}

      {/* Takeoff airplane overlay */}
      <span
        ref={planeRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-0 z-20 -translate-y-1/2 opacity-0"
        style={{ willChange: 'transform, opacity' }}
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ filter: 'drop-shadow(0 4px 8px rgba(32, 27, 22, 0.24))' }}
        >
          <path
            d="M22 12L3 3.5L6.8 11.2L14.5 12L6.8 12.8L3 20.5L22 12Z"
            fill="#F4EFE6"
            stroke="#201B16"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M6.8 12L14.5 12L3 20.5L6.8 12Z"
            fill="#C9963F"
            fillOpacity="0.85"
          />
        </svg>
      </span>
    </button>
  );
}
