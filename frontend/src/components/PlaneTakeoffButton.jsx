import { useEffect, useRef } from 'react';
import gsap from 'gsap';

export default function PlaneTakeoffButton({
  children,
  className = '',
  onClick,
  ...rest
}) {
  const btnRef = useRef(null);
  const labelRef = useRef(null);
  const planeRef = useRef(null);
  const tlRef = useRef(null);
  const clickLockRef = useRef(false);

  useEffect(() => {
    return () => {
      tlRef.current?.kill();
    };
  }, []);

  const runTakeoff = ({ onDone, duration = 0.52 } = {}) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onDone?.();
      return;
    }

    const btn = btnRef.current;
    const label = labelRef.current;
    const plane = planeRef.current;
    if (!btn || !label || !plane) {
      onDone?.();
      return;
    }

    const width = btn.offsetWidth || 160;

    tlRef.current?.kill();
    tlRef.current = gsap
      .timeline({
        onComplete: () => {
          clickLockRef.current = false;
          gsap.set(plane, { opacity: 0, x: -28 });
          gsap.to(label, { opacity: 1, duration: 0.16, ease: 'power1.out' });
          onDone?.();
        }
      })
      .to(label, {
        opacity: 0,
        duration: 0.12,
        ease: 'power1.out'
      })
      .fromTo(
        plane,
        { x: -28, y: 0, rotation: 0, opacity: 1 },
        {
          x: width + 28,
          y: 0,
          rotation: 0,
          opacity: 1,
          duration,
          ease: 'power2.inOut'
        },
        0.04
      );
  };

  const handlePointerEnter = (e) => {
    if (e?.pointerType === 'touch' || clickLockRef.current) return;
    runTakeoff({ duration: 0.55 });
  };

  const handleClick = (e) => {
    if (clickLockRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClick?.(e);
      return;
    }

    clickLockRef.current = true;
    runTakeoff({
      duration: 0.44,
      onDone: () => onClick?.(e)
    });
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
      className={`relative overflow-hidden ${className}`}
      {...rest}
    >
      <span
        ref={labelRef}
        className="inline-flex items-center justify-center gap-2.5"
        style={{ willChange: 'opacity' }}
      >
        {children}
      </span>

      {/* Straight runway airplane overlay */}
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
        >
          <path
            d="M22 12L3 4L6.8 11.2L14.5 12L6.8 12.8L3 20L22 12Z"
            fill="#F4EFE6"
            stroke="#201B16"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d="M6.8 12L14.5 12L3 20L6.8 12Z"
            fill="#C9963F"
          />
        </svg>
      </span>
    </button>
  );
}
