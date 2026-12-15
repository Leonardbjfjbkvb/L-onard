import { useEffect, useRef, type RefObject } from 'react';
import type { AudioLevelsRef, LiveConnectionStatus } from '../hooks/useTeddyLive';

interface AcousticPresenceProps {
  status: LiveConnectionStatus;
  levelsRef: RefObject<AudioLevelsRef>;
}

export function AcousticPresence({ status, levelsRef }: AcousticPresenceProps) {
  const outerRingRef = useRef<SVGCircleElement | null>(null);
  const middleRingRef = useRef<SVGCircleElement | null>(null);
  const innerRingRef = useRef<SVGCircleElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let smoothedLevel = 0;

    const animate = (time: number) => {
      const levels = levelsRef.current;
      const target =
        status === 'speaking'
          ? Math.max(0.18, levels?.output ?? 0)
          : status === 'listening'
            ? Math.max(0.05, levels?.input ?? 0)
            : status === 'connecting'
              ? 0.14 + Math.sin(time * 0.004) * 0.06
              : 0;

      smoothedLevel += (target - smoothedLevel) * 0.18;

      const gentleBreath = status === 'idle' ? Math.sin(time * 0.0014) * 1.4 : 0;

      if (outerRingRef.current) {
        const rOuter = 68 + smoothedLevel * 14 + gentleBreath;
        outerRingRef.current.setAttribute('r', rOuter.toFixed(2));
        outerRingRef.current.setAttribute(
          'stroke-opacity',
          (status === 'idle' ? 0.25 : 0.35 + smoothedLevel * 0.45).toFixed(2)
        );
      }

      if (middleRingRef.current) {
        const rMid = 52 + smoothedLevel * 9 + gentleBreath * 0.6;
        middleRingRef.current.setAttribute('r', rMid.toFixed(2));
        middleRingRef.current.setAttribute(
          'stroke-opacity',
          (status === 'idle' ? 0.4 : 0.55 + smoothedLevel * 0.4).toFixed(2)
        );
      }

      if (innerRingRef.current) {
        const rInner = 36 + smoothedLevel * 5;
        innerRingRef.current.setAttribute('r', rInner.toFixed(2));
      }

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(rafId);
  }, [levelsRef, status]);

  const isActive = status === 'listening' || status === 'speaking' || status === 'connecting';

  return (
    <div className="relative flex h-44 w-44 items-center justify-center select-none" aria-hidden="true">
      <svg viewBox="0 0 180 180" className="h-full w-full overflow-visible">
        <circle
          ref={outerRingRef}
          cx="90"
          cy="90"
          r="68"
          fill="none"
          stroke="#8C6F47"
          strokeWidth="1"
          strokeOpacity="0.28"
        />
        <circle
          ref={middleRingRef}
          cx="90"
          cy="90"
          r="52"
          fill="none"
          stroke="#8C6F47"
          strokeWidth="1.25"
          strokeOpacity="0.45"
        />
        <circle
          ref={innerRingRef}
          cx="90"
          cy="90"
          r="36"
          fill={isActive ? '#1C1915' : '#FCF9F4'}
          stroke="#1C1915"
          strokeWidth="1.25"
          className="transition-colors duration-300 ease-editorial"
        />
        <text
          x="90"
          y="94"
          textAnchor="middle"
          className="font-serif text-[20px] tracking-[0.06em]"
          fill={isActive ? '#FCF9F4' : '#1C1915'}
        >
          T
        </text>
      </svg>
    </div>
  );
}
