import { composerBySlug, concertsByComposer, COMPOSERS, type Composer } from "@/lib/composers";
import { effectiveDay, isOngoing, sortByEffectiveDate } from "@/lib/filter";
import { ddayInfo } from "@/lib/format";
import type { Concert } from "@/types/domain";

export interface ComposerEntry {
  composer: Composer;
  /** 아직 끝나지 않은 공연 (날짜순) */
  concerts: Concert[];
}

/** 기간 공연(이미 시작한 장기 공연)이 아닌 가장 가까운 공연. 없으면 첫 공연 */
export const firstDated = (concerts: Concert[]): Concert => concerts.find((c) => !isOngoing(c)) ?? concerts[0];

export const upcoming = (concerts: Concert[]): Concert[] => sortByEffectiveDate(concerts.filter((c) => ddayInfo(c).kind !== "past"));

/** 예정 공연이 있는 작곡가, 가장 가까운 공연이 있는 순 */
export function composerEntries(concerts: Concert[]): ComposerEntry[] {
  const by = concertsByComposer(upcoming(concerts));
  return COMPOSERS.filter((c) => by.has(c.slug))
    .map((composer) => ({ composer, concerts: by.get(composer.slug)! }))
    .sort((a, b) => effectiveDay(firstDated(a.concerts)) - effectiveDay(firstDated(b.concerts)));
}

export function composerEntry(concerts: Concert[], slug: string): ComposerEntry | null {
  const composer = composerBySlug(slug);
  return composer ? { composer, concerts: concertsByComposer(upcoming(concerts)).get(slug) ?? [] } : null;
}
