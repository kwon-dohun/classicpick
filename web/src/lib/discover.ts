import { ddayInfo } from "@/lib/format";
import type { MoodTag } from "@/lib/mood";
import { moodTagsOf } from "@/lib/mood";
import type { Concert, MasterWork, Track } from "@/types/domain";

/** 곡 slug -> 그 곡이 프로그램에 들어 있는 "예정" 공연들 (날짜 오름차순). 이미 끝난 공연은 제외 */
export function upcomingConcertsByWork(concerts: Concert[], now: Date = new Date()): Map<string, Concert[]> {
  const map = new Map<string, Concert[]>();
  const sorted = [...concerts].sort((a, b) => (a.concert_date < b.concert_date ? -1 : a.concert_date > b.concert_date ? 1 : 0));
  for (const c of sorted) {
    if (ddayInfo(c, now).kind === "past") continue;
    const seen = new Set<string>();
    for (const p of c.programs) {
      const slug = p.work?.slug;
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      const list = map.get(slug);
      if (list) list.push(c);
      else map.set(slug, [c]);
    }
  }
  return map;
}

/** 재현 가능한 의사난수 (mulberry32) */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** slug 순으로 정렬한 뒤 seed 로 섞는다 -> 같은 seed 면 입력 순서와 상관없이 같은 덱 */
export function shuffleSeeded<T extends { slug: string }>(items: T[], seed: number): T[] {
  const a = [...items].sort((x, y) => (x.slug < y.slug ? -1 : x.slug > y.slug ? 1 : 0));
  const r = rng(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export interface DeckOptions {
  tag: MoodTag | null;
  onlyUpcoming: boolean;
  seed: number;
}

export function buildDeck(works: MasterWork[], upcoming: Map<string, Concert[]>, opt: DeckOptions): MasterWork[] {
  const pool = works.filter((w) => {
    if (opt.tag && !moodTagsOf(w).includes(opt.tag)) return false;
    if (opt.onlyUpcoming && !upcoming.has(w.slug)) return false;
    return true;
  });
  return shuffleSeeded(pool, opt.seed);
}

/** 태그별 곡 수 (현재 "예정 공연만" 설정 기준) */
export function tagCounts(works: MasterWork[], upcoming: Map<string, Concert[]>, onlyUpcoming: boolean) {
  const counts = new Map<MoodTag | "ALL", number>();
  for (const w of works) {
    if (onlyUpcoming && !upcoming.has(w.slug)) continue;
    counts.set("ALL", (counts.get("ALL") ?? 0) + 1);
    for (const t of moodTagsOf(w)) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  return counts;
}

/**
 * 플레이어 큐용 Track. 예정 공연이 있으면 가장 가까운 공연의 프로그램 위치를 키로 써서
 * 공연 상세 페이지의 같은 곡과 "재생 중" 표시가 일치하게 한다. 없으면 탐색 전용 키.
 */
export function trackForWork(work: MasterWork, firstConcert: Concert | undefined): Track {
  if (firstConcert) {
    const p = firstConcert.programs.find((x) => x.work?.slug === work.slug);
    if (p) return { key: `${firstConcert.id}:${work.slug}:${p.order_index}`, concertId: firstConcert.id, concertTitle: firstConcert.title, work };
  }
  return { key: `discover:${work.slug}`, concertId: "", concertTitle: "클픽 탐색", work };
}
