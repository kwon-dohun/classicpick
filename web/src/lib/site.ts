/** 사이트 기준 도메인. Vercel 환경변수 NEXT_PUBLIC_SITE_URL 로 덮어씁니다. */
export const DEFAULT_SITE_URL = "https://classicpick.vercel.app";
export const SITE_NAME = "클픽";
export const SITE_TAGLINE = "듣고 나서 고르는 클래식 공연";

/** 끝 슬래시 제거 · 프로토콜 누락 보정 · 잘못된 값이면 기본값 */
export function normalizeSiteUrl(raw: string | undefined | null): string {
  let v = (raw ?? "").trim();
  if (!v) return DEFAULT_SITE_URL;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (!/^[a-z0-9.-]+$/i.test(u.hostname)) return DEFAULT_SITE_URL;
    return `${u.protocol}//${u.host}`;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function getSiteUrl(): string {
  // NEXT_PUBLIC_* 는 빌드 시점에 치환되므로 정적 접근 형태를 유지합니다.
  return normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
}

export function concertPath(id: string): string {
  return `/concerts/${encodeURIComponent(id)}`;
}

export function absoluteUrl(path: string): string {
  return `${getSiteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}
