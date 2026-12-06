import type { Category, Concert, Instrument, Program, Track } from "@/types/domain";
import { dayNumber, instrumentLabel, kstParts, monthKey, CATEGORY_LABEL } from "@/lib/format";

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

/** 공연 유형: 곡 매핑이 아니라 공연명 키워드로 분류 (곡목이 없는 공연도 걸러지게). 어느 것도 아니면 "etc" */
export type Kind = "orchestra" | "recital" | "vocal" | "crossover" | "family" | "etc";
export const KIND_ORDER: Kind[] = ["orchestra", "recital", "vocal", "crossover", "family", "etc"];
export const KIND_LABEL: Record<Kind, string> = {
  orchestra: "오케스트라", recital: "독주·실내악", vocal: "성악·합창", crossover: "영화음악·크로스오버", family: "어린이·가족", etc: "기타",
};
// 위에서부터 먼저 맞는 유형 (예: "지브리 키즈 콘서트" 는 family)
const KIND_RULES: [Kind, RegExp][] = [
  ["family", /키즈|어린이|가족|동화|패밀리|kids|아이와/i],
  ["crossover", /OST|영화|지브리|디즈니|캐롤|크리스마스|재즈|뮤지컬|팝스|시네마|애니메이션|게임|인 콘서트|in concert|뉴에이지|크로스오버/i],
  ["vocal", /합창|성악|오페라|아리아|가곡|독창|콰이어|코러스|코랄|choir|소프라노|테너|바리톤|메조/i],
  ["recital", /리사이틀|독주|실내악|사중주|오중주|삼중주|이중주|트리오|콰르텟|앙상블|듀오|recital|피아노|바이올린|첼로|플루트|오르간|피아니스트|바이올리니스트|첼리스트|솔로이스트|트롬본|클라리넷|색소폰|하프/i],
  ["orchestra", /교향|필하모닉|심포니|오케스트라|협주곡|시향|경기필|philharmonic|symphony|orchestra|챔버/i],
];
export function kindOf(c: Pick<Concert, "title">): Kind {
  return KIND_RULES.find(([, re]) => re.test(c.title))?.[0] ?? "etc";
}

/** 날짜 빠른 선택: 오늘부터 7일 이내 / 가까운 주말(토·일, 일요일이면 다음 주말) */
export type When = "week" | "weekend";
export const WHEN_ORDER: When[] = ["weekend", "week"];
export const WHEN_LABEL: Record<When, string> = { weekend: "이번 주말", week: "7일 이내" };

const dayOf = (input: Date | string): number => {
  const p = kstParts(input);
  return dayNumber(p.year, p.month, p.day);
};

/** 이미 시작했지만 아직 안 끝난 장기 공연 (회차 날짜를 몰라 시작일이 과거로 보인다) */
export function isOngoing(c: Pick<Concert, "concert_date" | "run_end_date">, now: Date = new Date()): boolean {
  if (!c.run_end_date) return false;
  const today = dayOf(now);
  const [y, m, d] = c.run_end_date.slice(0, 10).split("-").map(Number);
  return dayOf(c.concert_date) < today && dayNumber(y, m, d) >= today;
}

/** 정렬·월 필터용 날짜: 진행 중인 장기 공연은 "오늘"로 본다 */
export function effectiveDay(c: Pick<Concert, "concert_date" | "run_end_date">, now: Date = new Date()): number {
  return isOngoing(c, now) ? dayOf(now) : dayOf(c.concert_date);
}

export function effectiveMonthKey(c: Pick<Concert, "concert_date" | "run_end_date">, now: Date = new Date()): string {
  return isOngoing(c, now) ? monthKey(now.toISOString()) : monthKey(c.concert_date);
}

function inWhen(c: Pick<Concert, "concert_date" | "run_end_date">, when: When, now: Date): boolean {
  if (isOngoing(c, now)) return false; // 어느 날 공연인지 모르니 주말·이번 주에는 넣지 않는다
  const today = dayOf(now);
  const dow = (today + 4) % 7; // 0=일 … 6=토 (1970-01-01 은 목요일)
  let start = today;
  let end = today + 6;
  if (when === "weekend") {
    if (dow === 0) [start, end] = [today + 6, today + 7];
    else if (dow === 6) end = today + 1;
    else [start, end] = [today + (6 - dow), today + (7 - dow)];
  }
  const d = dayOf(c.concert_date);
  return d >= start && d <= end;
}

export interface Filters {
  /** 보여줄 공연 범위 (기본: 주요 콘서트홀) */
  scope: Scope;
  /** "2026.12" 형식, null = 전체 */
  month: string | null;
  /** 이번 주 / 이번 주말 빠른 선택 (month 와 동시에 쓰지 않음) */
  when: When | null;
  kind: Kind | null;
  venue: string | null;
  category: Category | null;
  instrument: Instrument | null;
  query: string;
}

export const EMPTY_FILTERS: Filters = { scope: DEFAULT_SCOPE, month: null, when: null, kind: null, venue: null, category: null, instrument: null, query: "" };

export function isFiltered(f: Filters): boolean {
  return Boolean(f.scope !== DEFAULT_SCOPE || f.month || f.when || f.kind || f.venue || f.category || f.instrument || f.query.trim());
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
    if (f.month && effectiveMonthKey(c) !== f.month) return false;
    if (f.when && !inWhen(c, f.when, new Date())) return false;
    if (f.kind && kindOf(c) !== f.kind) return false;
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
  const month = f.month && scoped.some((c) => effectiveMonthKey(c) === f.month) ? f.month : null;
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
  return [...new Set(concerts.map((c) => effectiveMonthKey(c)))].sort();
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

/** 유형별 공연 수 (다른 필터는 그대로 적용) — 칩에 개수를 보여주고 0건 유형은 숨기는 데 쓴다 */
export function kindCounts(concerts: Concert[], f: Filters, haystacks?: Map<string, string>): Record<Kind, number> {
  const out = Object.fromEntries(KIND_ORDER.map((k) => [k, 0])) as Record<Kind, number>;
  for (const c of filterConcerts(concerts, { ...f, kind: null }, haystacks)) out[kindOf(c)]++;
  return out;
}

/** 가까운 날짜순 (진행 중인 장기 공연은 오늘 날짜로) */
export function sortByEffectiveDate(concerts: Concert[]): Concert[] {
  const now = new Date();
  return [...concerts].sort((a, b) => effectiveDay(a, now) - effectiveDay(b, now) || (a.concert_date < b.concert_date ? -1 : 1));
}
