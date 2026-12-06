import { formatDateCompact, shortComposer, venueShort } from "@/lib/format";
import type { Concert } from "@/types/domain";

/** 포스터 하단 큰 글씨: 첫 번째 매핑된 곡의 작곡가 (없으면 공연장) */
export function posterHeadline(c: Concert): string {
  const first = c.programs.find((p) => p.work)?.work;
  return first ? shortComposer(first.composer_ko) : venueShort(c.venue);
}

export function posterProps(c: Concert) {
  return {
    seed: c.id,
    title: c.title,
    headline: posterHeadline(c),
    venue: venueShort(c.venue),
    dateText: formatDateCompact(c.concert_date),
    posterUrl: c.poster_url,
  };
}

export function mappedCount(c: Concert): number {
  return c.programs.filter((p) => p.work).length;
}
