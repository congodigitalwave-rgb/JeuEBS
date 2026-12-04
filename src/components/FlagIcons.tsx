import React from 'react';

export function EuFlagIcon({ className = 'w-7 h-5' }: { className?: string }) {
  const stars = Array.from({ length: 12 }, (_, i) => {
    const angle = (i * 30 * Math.PI) / 180;
    const cx = 18 + Math.cos(angle) * 7.2;
    const cy = 12 + Math.sin(angle) * 7.2;
    return { cx, cy };
  });

  return (
    <svg
      viewBox="0 0 36 24"
      className={className}
      aria-label="Drapeau de l'Union européenne"
      role="img"
    >
      <rect width="36" height="24" rx="2" fill="#003399" />
      {stars.map((s, idx) => (
        <circle key={idx} cx={s.cx} cy={s.cy} r="1.15" fill="#FFCC00" />
      ))}
    </svg>
  );
}

export function CongoFlagIcon({ className = 'w-7 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 24"
      className={className}
      aria-label="Drapeau de la République du Congo"
      role="img"
    >
      <clipPath id="congo-clip">
        <rect width="36" height="24" rx="2" />
      </clipPath>
      <g clipPath="url(#congo-clip)">
        <rect width="36" height="24" fill="#FBDE4A" />
        <polygon points="0,0 25,0 0,24" fill="#009543" />
        <polygon points="36,24 11,24 36,0" fill="#DC241F" />
      </g>
    </svg>
  );
}
