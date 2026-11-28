import { useEffect, useState } from 'react';

/** احتفال هادئ عند تفتح أول زهرة: بتلات قليلة ترتفع وتتلاشى */
export function Celebration() {
  const [petal, setPetal] = useState<string | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      setPetal((e as CustomEvent).detail?.petal ?? '#F4D3DF');
      setTimeout(() => setPetal(null), 2600);
    };
    window.addEventListener('hq-celebrate', on);
    return () => window.removeEventListener('hq-celebrate', on);
  }, []);
  if (!petal) return null;
  const c = petal === '#FBFAF7' ? '#EFE8DA' : petal;
  return (
    <div className="pointer-events-none fixed inset-0 z-[90]" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => (
        <svg key={i} viewBox="0 0 20 28" width={14 + (i % 4) * 4} className="absolute"
          style={{ left: `${8 + ((i * 37) % 84)}%`, bottom: `${18 + ((i * 23) % 30)}%`, animation: `petals ${1.6 + (i % 5) * 0.2}s ${i * 0.06}s var(--ease-ios) both` }}>
          <path d="M10 0 C 18 8 18 20 10 28 C 2 20 2 8 10 0 Z" fill={c} opacity="0.85" />
        </svg>
      ))}
    </div>
  );
}
