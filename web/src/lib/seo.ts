import { formatDateTime, shortComposer, venueShort } from "@/lib/format";
import type { Concert } from "@/types/domain";

/** 곡 이름이 너무 길면 말줄임 (OG 카드 / meta description 용) */
export function clip(text: string, max: number): string {
  const chars = Array.from(text.trim());
  return chars.length <= max ? chars.join("") : `${chars.slice(0, max - 1).join("")}…`;
}

/** "베토벤 교향곡 9번 라단조 Op.125 ‘합창’" — 마스터에 매핑된 곡 우선, 없으면 곡목 원문 */
export function featuredPieces(c: Concert, limit = 3): string[] {
  const out: string[] = [];
  for (const p of c.programs) {
    if (out.length >= limit) break;
    if (p.work) out.push(`${shortComposer(p.work.composer_ko)} ${p.work.title_ko}`);
  }
  if (out.length < limit) {
    for (const p of c.programs) {
      if (out.length >= limit) break;
      const raw = p.raw_title.trim();
      if (!p.work && raw) out.push(raw);
    }
  }
  return out;
}

export function concertDescription(c: Concert): string {
  const pieces = featuredPieces(c, 3);
  const head = `${formatDateTime(c.concert_date)} · ${venueShort(c.venue)}`;
  const body = pieces.length ? ` 대표 곡: ${pieces.join(", ")}.` : "";
  return clip(`${head}.${body} 곡마다 하이라이트 구간을 먼저 들어보고 고르세요.`, 160);
}

export function concertMetaTitle(c: Concert): string {
  const first = featuredPieces(c, 1)[0];
  const t = c.title.trim();
  // 제목에 이미 첫 곡이 들어 있으면 중복 표기하지 않음
  const combined = first ? `${t} · ${first}` : t;
  // 검색 결과 제목은 대략 60자 안팎에서 잘리므로, 넘치면 공연명만 사용
  return first && !t.includes(first) && Array.from(combined).length <= 56 ? combined : t;
}
