export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      className={className}
      role="img"
      aria-label="클픽 로고"
    >
      <defs>
        <linearGradient id="cp-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8a2347" />
          <stop offset="1" stopColor="#3d0e20" />
        </linearGradient>
        <linearGradient id="cp-logo-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0d58f" />
          <stop offset="1" stopColor="#b98a3c" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#cp-logo-bg)" />
      <g fill="url(#cp-logo-gold)">
        <ellipse cx="190" cy="352" rx="58" ry="42" transform="rotate(-22 190 352)" />
        <ellipse cx="350" cy="318" rx="58" ry="42" transform="rotate(-22 350 318)" />
        <rect x="226" y="142" width="22" height="206" rx="4" />
        <rect x="386" y="108" width="22" height="206" rx="4" />
        <path d="M226 138 L408 98 L408 150 L226 192 Z" />
      </g>
    </svg>
  );
}
