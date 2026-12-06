/** "R석 60,000원, S석 40,000원" / "전석무료" → 최저·최고가 (원). 가격을 못 읽으면 null */
export function priceRange(info: string | null): { min: number; max: number } | null {
  if (!info) return null;
  const nums = [...info.matchAll(/(\d[\d,]*)\s*원/g)].map((m) => Number(m[1].replace(/,/g, "")));
  if (nums.length) return { min: Math.min(...nums), max: Math.max(...nums) };
  return /무료/.test(info) ? { min: 0, max: 0 } : null;
}

export function priceText(info: string | null): string | null {
  const r = priceRange(info);
  if (!r) return null;
  if (r.max === 0) return "무료";
  const f = (n: number) => `${n.toLocaleString("ko-KR")}원`;
  return r.min === r.max ? f(r.min) : `${f(r.min)}~`;
}

export type PriceBand = "free" | "u30" | "u50" | "o50";
export const PRICE_ORDER: PriceBand[] = ["free", "u30", "u50", "o50"];
export const PRICE_LABEL: Record<PriceBand, string> = { free: "무료", u30: "3만원 이하", u50: "3~5만원", o50: "5만원 이상" };

/** 최저가 기준 구간 */
export function bandOf(info: string | null): PriceBand | null {
  const r = priceRange(info);
  if (!r) return null;
  if (r.max === 0) return "free";
  return r.min <= 30000 ? "u30" : r.min <= 50000 ? "u50" : "o50";
}
