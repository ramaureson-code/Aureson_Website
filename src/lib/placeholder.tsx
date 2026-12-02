import { useId } from 'react';
import { swatch } from './colors';

/** Brand-coloured T-shirt illustration used until real product photos are uploaded. */
export function PlaceholderTee({ color = 'Red', label }: { color?: string; label?: string }) {
  const fill = swatch(color);
  const dark = fill.toLowerCase() === '#0b0f0f';
  const gid = 'g' + useId().replace(/:/g, ''); // one id per drawing, so repeated cards never share a duplicate id
  return (
    <svg viewBox="0 0 200 220" className="h-full w-full" role="img" aria-label={label || 'T-shirt'}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={dark ? 0.22 : 0.45} />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path d="M70 22 L35 40 L12 82 L42 98 L55 82 L55 192 Q55 200 63 200 L137 200 Q145 200 145 192 L145 82 L158 98 L188 82 L165 40 L130 22 Q100 48 70 22Z"
        fill={fill} stroke="rgba(0,0,0,.12)" strokeWidth="1.5" />
      <path d="M70 22 L35 40 L12 82 L42 98 L55 82 L55 192 Q55 200 63 200 L137 200 Q145 200 145 192 L145 82 L158 98 L188 82 L165 40 L130 22 Q100 48 70 22Z"
        fill={`url(#${gid})`} />
      <path d="M70 22 Q100 48 130 22" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="3" />
      <path d="M100 96 L82 134 L100 128 L118 134Z" fill="#e5232d" opacity={dark || fill === '#e5232d' ? 0.95 : 0.9} />
    </svg>
  );
}

/** Shorts illustration for lower-body placeholders. */
export function PlaceholderShorts({ color = 'Black', label }: { color?: string; label?: string }) {
  const fill = swatch(color);
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" role="img" aria-label={label || 'Shorts'}>
      <path d="M40 40h120l10 110q0 8-8 8h-48q-6 0-8-8l-10-62-10 62q-2 8-8 8H38q-8 0-8-8z" fill={fill} stroke="rgba(0,0,0,.14)" strokeWidth="1.5" />
      <path d="M40 40h120v14H40z" fill="rgba(255,255,255,.18)" />
      <path d="M100 54v30" stroke="#e5232d" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}
