"use client";

import { useId, useState } from "react";

const PALETTES = [
  { a: "#5a1530", b: "#1d0a15", g: "#e2bd72" },
  { a: "#15304f", b: "#091321", g: "#ecd9ac" },
  { a: "#21443a", b: "#0c1a16", g: "#dcb872" },
  { a: "#47235a", b: "#170b1f", g: "#f3cfa6" },
  { a: "#32323d", b: "#101015", g: "#d79a68" },
  { a: "#6a301d", b: "#1f0e09", g: "#eccf92" },
] as const;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 실제 포스터가 아닌 자리표시자(placehold.co 등)는 생성 아트로 대체 */
export function isRealPoster(url: string | null): url is string {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return !/(^|\.)placehold\.co$|(^|\.)placeholder\.com$|(^|\.)example\.(com|org)$/i.test(host);
  } catch {
    return false;
  }
}

interface PosterProps {
  seed: string;
  title: string;
  /** 포스터 하단에 크게 표시할 이름 (대표 작곡가) */
  headline: string;
  venue: string;
  dateText: string;
  posterUrl: string | null;
  className?: string;
}

export function Poster({ seed, title, headline, venue, dateText, posterUrl, className = "" }: PosterProps) {
  const uid = useId().replace(/:/g, "");
  const [broken, setBroken] = useState(false);
  const pal = PALETTES[hash(seed) % PALETTES.length];
  const h = hash(seed + "x");

  if (isRealPoster(posterUrl) && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={posterUrl}
        alt={`${title} 포스터`}
        loading="lazy"
        onError={() => setBroken(true)}
        className={`aspect-[3/4] w-full rounded-xl object-cover ${className}`}
      />
    );
  }

  const glowX = 70 + (h % 160);
  const size = headline.length > 6 ? 26 : headline.length > 4 ? 32 : 40;

  return (
    <svg
      viewBox="0 0 300 400"
      role="img"
      aria-label={`${title} 포스터`}
      className={`aspect-[3/4] w-full rounded-xl ${className}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor={pal.a} />
          <stop offset="1" stopColor={pal.b} />
        </linearGradient>
        <radialGradient id={`glow-${uid}`} cx={glowX / 300} cy="0.28" r="0.55">
          <stop offset="0" stopColor={pal.g} stopOpacity="0.55" />
          <stop offset="1" stopColor={pal.g} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="300" height="400" fill={`url(#bg-${uid})`} />
      <rect width="300" height="400" fill={`url(#glow-${uid})`} />
      <circle cx={glowX} cy="112" r="64" fill="none" stroke={pal.g} strokeOpacity="0.35" strokeWidth="1.2" />
      <circle cx={glowX} cy="112" r="92" fill="none" stroke={pal.g} strokeOpacity="0.18" strokeWidth="1" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          d={`M-10 ${178 + i * 11} C 80 ${170 + i * 11 + (h % 9)}, 190 ${190 + i * 11 - (h % 7)}, 310 ${176 + i * 11}`}
          fill="none"
          stroke={pal.g}
          strokeOpacity="0.55"
          strokeWidth="1.1"
        />
      ))}
      <g fill={pal.g} transform={`translate(${glowX - 34} 104) scale(0.2)`} opacity="0.95">
        <ellipse cx="190" cy="352" rx="58" ry="42" transform="rotate(-22 190 352)" />
        <rect x="226" y="142" width="22" height="206" rx="4" />
        <path d="M226 138 L330 118 L330 168 L226 192 Z" />
      </g>
      <text x="22" y="330" fill={pal.g} fontSize={size} fontWeight="700" style={{ fontFamily: "var(--font-display)" }}>
        {headline}
      </text>
      <text x="22" y="356" fill="#fff" fillOpacity="0.8" fontSize="13" letterSpacing="1.5">
        {venue}
      </text>
      <text x="22" y="376" fill={pal.g} fillOpacity="0.9" fontSize="12" letterSpacing="2">
        {dateText}
      </text>
    </svg>
  );
}
