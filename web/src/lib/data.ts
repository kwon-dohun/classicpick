import { splitClassical } from "@/lib/classical";
import { dedupePrograms } from "@/lib/programs";
import type {
  BookingLink,
  Catalog,
  Concert,
  MasterWork,
  Performer,
  Program,
  RawMockFile,
  RawSupabaseConcert,
  RawSupabaseProgram,
} from "@/types/domain";
import { autoWorkFor } from "@/lib/autoWorks";
import { composerSlugs } from "@/lib/composers";
import { safeUrl, secureUrl } from "@/lib/format";

// ---------------------------------------------------------------------------
// 하이브리드 데이터 로더
//  - NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY 가 있으면 Supabase(PostgREST) 실시간 조회
//  - 없으면 web/data 의 master_works_150.json + mock_concerts.json 사용
//  - Supabase 조회가 실패해도 화면이 비지 않도록 목업으로 자동 대체 (fallbackReason 기록)
// ---------------------------------------------------------------------------

export function getSupabaseConfig(): { url: string; anonKey: string } | null {
  // NEXT_PUBLIC_* 는 빌드 시점에 치환되므로 반드시 정적 접근 형태로 읽어야 합니다.
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  if (!url || !anonKey) return null;
  if (!/^https?:\/\//i.test(url)) return null;
  return { url, anonKey };
}

const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function normalizeWork(w: MasterWork): MasterWork {
  return {
    ...w,
    aliases: asArray<string>(w.aliases),
    mood_tags: asArray<string>(w.mood_tags),
    instrument: w.instrument ?? null,
    youtube_video_id: w.youtube_video_id ?? null,
    highlight_start_sec: w.highlight_start_sec ?? null,
    highlight_end_sec: w.highlight_end_sec ?? null,
  };
}

function normalizePerformers(v: unknown): Performer[] {
  return asArray<Partial<Performer>>(v)
    .filter((p) => p && typeof p.name === "string" && p.name.trim() !== "")
    .map((p) => ({ name: String(p.name), role: typeof p.role === "string" && p.role ? p.role : null }));
}

/** 예매처 링크: http(s) 가 아닌 것·같은 URL·같은 예매처 이름 중복은 제거 (원래 순서 유지) */
export function normalizeBookingLinks(v: unknown): BookingLink[] {
  const urls = new Set<string>();
  const providers = new Set<string>();
  const out: BookingLink[] = [];
  for (const b of asArray<Partial<BookingLink>>(v)) {
    if (!b || typeof b.url !== "string") continue;
    const href = safeUrl(b.url.trim());
    if (!href) continue;
    const provider = typeof b.provider === "string" && b.provider.trim() ? b.provider.trim() : "예매처";
    if (urls.has(href) || providers.has(provider)) continue;
    urls.add(href);
    providers.add(provider);
    out.push({ provider, url: b.url.trim() });
  }
  return out;
}

// region / is_major_hall 컬럼이 생기기 전의 데이터(구버전 목업·업그레이드 전 DB)도 예전처럼 보이도록 하는 보정.
// 예술의전당·롯데콘서트홀은 서울의 주요 콘서트홀이었다.
const LEGACY_MAJOR_VENUE = /^(예술의전당|롯데콘서트홀)/;

export function normalizeRegion(region: unknown, venue: string): string | null {
  if (typeof region === "string" && region.trim()) return region.trim();
  return LEGACY_MAJOR_VENUE.test(venue) ? "서울" : null;
}

export function normalizeMajor(flag: unknown, venue: string): boolean {
  return typeof flag === "boolean" ? flag : LEGACY_MAJOR_VENUE.test(venue);
}

/** 곡 매핑으로 알게 된 작곡가 + 파이프라인이 제목·곡목에서 찾은 작곡가를 합친다 */
function withComposers(c: Concert, declared?: string[]): Concert {
  const programs = dedupePrograms(c.programs);
  return { ...c, programs, composers: composerSlugs(declared, programs) };
}

const byDate = (a: Concert, b: Concert) => (a.concert_date < b.concert_date ? -1 : a.concert_date > b.concert_date ? 1 : 0);

/** 목업 JSON: programs[].work_slug 를 마스터 slug 와 조인 */
export function normalizeMock(masters: MasterWork[], mock: RawMockFile): Concert[] {
  const bySlug = new Map(masters.map((w) => [w.slug, normalizeWork(w)]));
  return mock.concerts
    .map<Concert>((c) => withComposers({
      id: c.kopis_id,
      kopis_id: c.kopis_id,
      title: c.title,
      venue: c.venue,
      region: normalizeRegion(c.region, c.venue),
      is_major_hall: normalizeMajor(c.is_major_hall, c.venue),
      concert_date: c.concert_date,
      run_end_date: c.run_end_date ?? null,
      performers: normalizePerformers(c.performers),
      poster_url: secureUrl(c.poster_url ?? null),
      price_info: c.price_info ?? null,
      booking_links: normalizeBookingLinks(c.booking_links),
      composers: [],
      programs: [...c.programs]
        .sort((a, b) => a.order_index - b.order_index)
        .map<Program>((p) => ({
          order_index: p.order_index,
          raw_title: p.raw_title,
          work: p.work_slug ? (bySlug.get(p.work_slug) ?? null) : autoWorkFor(p.raw_title),
          match_confidence: p.match_confidence ?? null,
          match_method: p.match_method ?? null,
        })),
    }, c.composers))
    .sort(byDate);
}

function pickWork(v: RawSupabaseProgram["master_works"]): MasterWork | null {
  const w = Array.isArray(v) ? (v[0] ?? null) : v;
  return w ? normalizeWork(w) : null;
}

/** Supabase 응답: concerts?select=*,concert_programs(*,master_works(*)) */
export function normalizeSupabase(rows: RawSupabaseConcert[]): Concert[] {
  return rows
    .map<Concert>((c) => withComposers({
      id: c.id,
      kopis_id: c.kopis_id,
      title: c.title,
      venue: c.venue,
      region: normalizeRegion(c.region, c.venue),
      is_major_hall: normalizeMajor(c.is_major_hall, c.venue),
      concert_date: c.concert_date,
      run_end_date: c.run_end_date ?? null,
      performers: normalizePerformers(c.performers),
      poster_url: secureUrl(c.poster_url ?? null),
      price_info: c.price_info ?? null,
      booking_links: normalizeBookingLinks(c.booking_links),
      composers: [],
      programs: asArray<RawSupabaseProgram>(c.concert_programs)
        .sort((a, b) => a.order_index - b.order_index)
        .map<Program>((p) => ({
          order_index: p.order_index,
          raw_title: p.raw_title,
          work: pickWork(p.master_works),
          match_confidence: p.match_confidence ?? null,
          match_method: p.match_method ?? null,
        })),
    }, undefined))
    .sort(byDate);
}

/** 로컬 데이터: scripts/build_live_concerts.py 가 만든 실제 공연 스냅샷이 있으면 그것, 없으면 목업 */
export async function loadLocal(): Promise<{ concerts: Concert[]; source: "live" | "mock" }> {
  const [masters, live, mock] = await Promise.all([
    import("../../data/master_works_150.json"),
    import("../../data/live_concerts.json"),
    import("../../data/mock_concerts.json"),
  ]);
  const works = masters.default as unknown as MasterWork[];
  const liveFile = live.default as unknown as RawMockFile;
  if (liveFile.concerts.length > 0) return { concerts: normalizeMock(works, liveFile), source: "live" };
  return { concerts: normalizeMock(works, mock.default as unknown as RawMockFile), source: "mock" };
}

const SELECT =
  "*,concert_programs(order_index,raw_title,work_id,match_confidence,match_method,master_works(*))";

const PAGE_SIZE = 1000; // Supabase(PostgREST) 기본 max-rows
const MAX_PAGES = 30;

export async function fetchSupabaseConcerts(
  cfg: { url: string; anonKey: string },
  fetchImpl: typeof fetch = fetch,
): Promise<Concert[]> {
  // 공연이 많아져도 1000건에서 조용히 잘리지 않도록 limit/offset 으로 끝까지 읽는다 (id 로 정렬 순서를 고정)
  const rows: RawSupabaseConcert[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const q = `select=${encodeURIComponent(SELECT)}&order=concert_date.asc,id.asc&limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`;
    const res = await fetchImpl(`${cfg.url}/rest/v1/concerts?${q}`, {
      headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}`, Accept: "application/json" },
    });
    if (res.status === 416) break; // 범위를 벗어남 = 더 읽을 데이터 없음
    if (!res.ok) throw new Error(`Supabase ${res.status} ${res.statusText}`.trim());
    const part = (await res.json()) as RawSupabaseConcert[];
    if (!Array.isArray(part)) throw new Error("Supabase 응답 형식이 올바르지 않습니다");
    rows.push(...part);
    if (part.length < PAGE_SIZE) break;
  }
  return normalizeSupabase(rows);
}

let cached: Promise<Catalog> | null = null;

export function loadCatalog(): Promise<Catalog> {
  if (cached) return cached;
  cached = (async (): Promise<Catalog> => {
    const all = await loadAll();
    const { kept, hidden } = splitClassical(all.concerts);
    return { ...all, concerts: kept, hidden };
  })();
  // 실패 결과가 영구 캐시되지 않도록
  cached.catch(() => {
    cached = null;
  });
  return cached;
}

async function loadAll(): Promise<Catalog> {
  const cfg = getSupabaseConfig();
  if (!cfg) return loadLocal();
  try {
    return { concerts: await fetchSupabaseConcerts(cfg), source: "supabase" };
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e);
    return { ...(await loadLocal()), fallbackReason: reason };
  }
}
