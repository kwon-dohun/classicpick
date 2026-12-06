import type { Category, Concert, Instrument, Program, Track } from "@/types/domain";
import { instrumentLabel, monthKey, CATEGORY_LABEL } from "@/lib/format";

/** 수집·표시 범위: 주요 콘서트홀 / 서울·수도권 / 전국 */
export type Scope = "major" | "metro" | "all";
export const SCOPE_ORDER: Scope[] = ["major", "metro", "all"];
export const SCOPE_LABEL: Record<Scope, string> = { major: "주요 콘서트홀", metro: "서울·수도권", all: "전국" };
export const DEFAULT_SCOPE: Scope = "major";
export const METRO_REGIONS: ReadonlySet<string> = new Set(["서울", "경기", "인천"]);

export function inScope(c: Pick<Concert, "region" | "is_major_hall">, scope: Scope): boolean {
  if (scope === "major") return c.is_major_hall;
  if (scope === "metro") return c.region !== null && METRO_REGIONS.has(c.region);
  return true;
}

export interface Filters {
  /** 보여줄 공연 범위 (기본: 주요 콘서트홀) */
  scope: Scope;
  /** "2026.12" 형식, null = 전체 */
  month: string | null;
  venue: string | null;
  category: Category | null;
  instrument: Instrument | null;
  query: string;
}

export const EMPTY_FILTERS: Filters = { scope: DEFAULT_SCOPE, month: null, venue: null, category: null, instrument: null, query: "" };

export function isFiltered(f: Filters): boolean {
  return Boolean(f.scope !== DEFAULT_SCOPE || f.month || f.venue || f.category || f.instrument || f.query.trim());
}

const norm = (s: string) => s.normalize("NFC").toLowerCase();
const compact = (s: string) => s.replace(/[\s\-_.·・,:;/()'"‘’“”〈〉《》]+/g, "");

/** 공연명·공연장·연주자·곡명·작곡가·별칭을 하나의 검색 문자열로 */
export function buildHaystack(c: Concert): string {
  const parts: string[] = [c.title, c.venue, c.region ?? ""];
  for (const p of c.performers) parts.push(p.name, p.role ?? "");
  for (const pr of c.programs) {
    parts.push(pr.raw_title);
    const w = pr.work;
    if (w) {
      parts.push(w.composer_ko, w.composer_en, w.title_ko, w.title_en, ...w.aliases);
      parts.push(CATEGORY_LABEL[w.category]);
      if (w.instrument) parts.push(instrumentLabel(w.instrument));
    }
  }
  return norm(parts.join(" \n "));
}

export function matchesQuery(haystack: string, query: string): boolean {
  const tokens = norm(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const hay = haystack;
  const hayCompact = compact(haystack);
  return tokens.every((t) => hay.includes(t) || hayCompact.includes(compact(t)));
}

function programMatchesGenre(p: Program, f: Filters): boolean {
  const w = p.work;
  if (!w) return false;
  if (f.category && w.category !== f.category) return false;
  if (f.instrument && w.instrument !== f.instrument) return false;
  return true;
}

export function filterConcerts(concerts: Concert[], f: Filters, haystacks?: Map<string, string>): Concert[] {
  return concerts.filter((c) => {
    if (!inScope(c, f.scope)) return false;
    if (f.month && monthKey(c.concert_date) !== f.month) return false;
    if (f.venue && c.venue !== f.venue) return false;
    if ((f.category || f.instrument) && !c.programs.some((p) => programMatchesGenre(p, f))) return false;
    if (f.query.trim()) {
      const hay = haystacks?.get(c.id) ?? buildHaystack(c);
      if (!matchesQuery(hay, f.query)) return false;
    }
    return true;
  });
}

/** 데이터에 실제로 있는 공연장 (공연 수 많은 순, 같으면 이름순). scope 를 주면 그 범위 안에서만 */
export function availableVenues(concerts: Concert[], scope: Scope = "all"): { venue: string; count: number }[] {
  const count = new Map<string, number>();
  for (const c of concerts) if (inScope(c, scope)) count.set(c.venue, (count.get(c.venue) ?? 0) + 1);
  return [...count.entries()]
    .map(([venue, n]) => ({ venue, count: n }))
    .sort((a, b) => b.count - a.count || a.venue.localeCompare(b.venue, "ko"));
}

/** 범위가 바뀌어 더 이상 선택지에 없는 월·공연장 필터를 해제 */
export function sanitizeFilters(f: Filters, concerts: Concert[]): Filters {
  const scoped = concerts.filter((c) => inScope(c, f.scope));
  const venue = f.venue && scoped.some((c) => c.venue === f.venue) ? f.venue : null;
  const month = f.month && scoped.some((c) => monthKey(c.concert_date) === f.month) ? f.month : null;
  return venue === f.venue && month === f.month ? f : { ...f, venue, month };
}

/** 범위별 결과 수 (다른 필터는 그대로 적용) */
export function scopeCounts(concerts: Concert[], f: Filters, haystacks?: Map<string, string>): Record<Scope, number> {
  const out = { major: 0, metro: 0, all: 0 } as Record<Scope, number>;
  for (const s of SCOPE_ORDER) out[s] = filterConcerts(concerts, { ...f, scope: s }, haystacks).length;
  return out;
}

/** 데이터에 실제로 존재하는 공연 월 (오름차순) */
export function availableMonths(concerts: Concert[]): string[] {
  return [...new Set(concerts.map((c) => monthKey(c.concert_date)))].sort();
}

/** 데이터에 실제로 등장하는 협주곡 악기 (등장 빈도순) */
export function availableInstruments(concerts: Concert[]): Instrument[] {
  const count = new Map<Instrument, number>();
  for (const c of concerts)
    for (const p of c.programs) {
      const w = p.work;
      if (w && w.category === "CONCERTO" && w.instrument) count.set(w.instrument, (count.get(w.instrument) ?? 0) + 1);
    }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
}

/** 공연의 매핑된 곡들을 연주 순서대로 플레이어 큐로 */
export function tracksOfConcert(c: Concert): Track[] {
  const out: Track[] = [];
  for (const p of c.programs) {
    if (!p.work) continue;
    out.push({ key: `${c.id}:${p.work.slug}:${p.order_index}`, concertId: c.id, concertTitle: c.title, work: p.work });
  }
  return out;
}

export function trackOfProgram(c: Concert, p: Program): Track | null {
  if (!p.work) return null;
  return { key: `${c.id}:${p.work.slug}:${p.order_index}`, concertId: c.id, concertTitle: c.title, work: p.work };
}
