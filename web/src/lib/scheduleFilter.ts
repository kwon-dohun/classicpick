import { buildHaystack, effectiveDay, inScope, isOngoing, kindOf, matchesQuery, type Kind, type Scope } from "@/lib/filter";
import { dayNumber, kstParts } from "@/lib/format";
import { bandOf, priceRange, type PriceBand } from "@/lib/price";
import type { Concert } from "@/types/domain";

/** 일정 화면 필터 (여러 개 동시 선택). 값이 비어 있으면 그 조건은 없는 것 */
export type DayPart = "day" | "eve";
export interface SF {
  scope: Scope;
  query: string;
  /** YYYY-MM-DD (KST) */
  from: string | null;
  to: string | null;
  regions: string[];
  venues: string[];
  kinds: Kind[];
  part: DayPart | null;
  price: PriceBand | null;
}
export type Sort = "date" | "priceAsc";
export const SORT_LABEL: Record<Sort, string> = { date: "날짜순", priceAsc: "가격 낮은순" };
export const EMPTY_SF: SF = { scope: "major", query: "", from: null, to: null, regions: [], venues: [], kinds: [], part: null, price: null };
export const PART_LABEL: Record<DayPart, string> = { day: "낮 (17시 전)", eve: "저녁 (17시 이후)" };

export type Facet = "date" | "regions" | "venues" | "kinds" | "part" | "price";

const num = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return dayNumber(y, m, d);
};
const pad = (n: number) => String(n).padStart(2, "0");

/** 공연이 걸쳐 있는 마지막 날 (장기 공연은 종료일) */
const lastDay = (c: Concert) => (isOngoing(c) && c.run_end_date ? num(c.run_end_date.slice(0, 10)) : effectiveDay(c));

/** 낮/저녁 구분. 장기 공연은 회차 시각을 몰라 제외, 시각이 00:00(미상)이면 둘 다에 속한다 */
export function partsOf(c: Concert): DayPart[] {
  if (isOngoing(c)) return [];
  const p = kstParts(c.concert_date);
  if (p.hour === 0 && p.minute === 0) return ["day", "eve"];
  return [p.hour < 17 ? "day" : "eve"];
}

export function matches(c: Concert, f: SF, hay: Map<string, string>, skip?: Facet): boolean {
  if (!inScope(c, f.scope)) return false;
  if (skip !== "date" && (f.from || f.to)) {
    if (f.from && lastDay(c) < num(f.from)) return false;
    if (f.to && effectiveDay(c) > num(f.to)) return false;
  }
  if (skip !== "regions" && f.regions.length && !f.regions.includes(c.region ?? "기타")) return false;
  if (skip !== "venues" && f.venues.length && !f.venues.includes(c.venue)) return false;
  if (skip !== "kinds" && f.kinds.length && !f.kinds.includes(kindOf(c))) return false;
  if (skip !== "part" && f.part && !partsOf(c).includes(f.part)) return false;
  if (skip !== "price" && f.price && bandOf(c.price_info) !== f.price) return false;
  if (f.query.trim() && !matchesQuery(hay.get(c.id) ?? buildHaystack(c), f.query)) return false;
  return true;
}

/** 한 조건의 선택지별 건수 — 그 조건만 빼고 나머지 필터를 적용한 결과 기준 */
export function facetCounts(cs: Concert[], f: SF, hay: Map<string, string>, facet: Facet, keysOf: (c: Concert) => string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of cs) if (matches(c, f, hay, facet)) for (const k of keysOf(c)) m.set(k, (m.get(k) ?? 0) + 1);
  return m;
}

export const activeCount = (f: SF): number =>
  (f.from || f.to ? 1 : 0) + f.regions.length + f.venues.length + f.kinds.length + (f.part ? 1 : 0) + (f.price ? 1 : 0);

export function dateStr(offsetDays: number): string {
  const p = kstParts(new Date(Date.now() + offsetDays * 86_400_000));
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export type Preset = "today" | "weekend" | "week";
export const PRESET_LABEL: Record<Preset, string> = { today: "오늘", weekend: "이번 주말", week: "7일 이내" };
export function presetRange(p: Preset): [string, string] {
  if (p === "today") return [dateStr(0), dateStr(0)];
  if (p === "week") return [dateStr(0), dateStr(6)];
  const t = kstParts(new Date());
  const dow = (dayNumber(t.year, t.month, t.day) + 4) % 7; // 0=일 … 6=토
  if (dow === 6) return [dateStr(0), dateStr(1)];
  if (dow === 0) return [dateStr(6), dateStr(7)]; // 일요일엔 다음 주말
  return [dateStr(6 - dow), dateStr(7 - dow)];
}

/** 가격 낮은순 (가격을 모르는 공연은 맨 뒤) */
export const byPriceAsc = (a: Concert, b: Concert): number => (priceRange(a.price_info)?.min ?? Infinity) - (priceRange(b.price_info)?.min ?? Infinity);
