import composersJson from "../../data/composers.json";
import type { Concert, Program } from "@/types/domain";

/** data/composers.json 의 작곡가 한 명 (공연 제목·곡목 매칭용 사전이자 작곡가 화면의 원본) */
export interface Composer {
  slug: string;
  name_full_en: string;
  /** 화면 표기용 짧은 영문 이름 (Beethoven) */
  name_en: string;
  name_ko: string;
  born: number;
  died: number;
  country_ko: string;
  aliases_ko: string[];
  aliases_en: string[];
  /** 입문자용 소개 2문장 (두 번째 문장이 처음 들을 곡 추천) */
  intro_ko: string;
  /** "더 알아보기" 본문 (3~4문장) */
  bio_ko: string;
  /** 작품 규모·핵심 연표 짧은 항목들 */
  facts_ko: string[];
}

export const COMPOSERS: Composer[] = composersJson.composers;
const BY_SLUG = new Map(COMPOSERS.map((c) => [c.slug, c]));
const BY_FULL_EN = new Map(COMPOSERS.map((c) => [c.name_full_en, c.slug]));

export const composerBySlug = (slug: string): Composer | undefined => BY_SLUG.get(slug);

/** 파이프라인이 알려 준 slug + 매핑된 곡의 작곡가 → 사전 순서의 중복 없는 slug 목록 */
export function composerSlugs(declared: string[] | undefined, programs: Program[]): string[] {
  const found = new Set((declared ?? []).filter((s) => BY_SLUG.has(s)));
  for (const p of programs) {
    const s = p.work ? BY_FULL_EN.get(p.work.composer_en) : undefined;
    if (s) found.add(s);
  }
  return COMPOSERS.filter((c) => found.has(c.slug)).map((c) => c.slug);
}

/** 작곡가별 공연 (이미 날짜순인 목록을 받는다) */
export function concertsByComposer(concerts: Concert[]): Map<string, Concert[]> {
  const m = new Map<string, Concert[]>();
  for (const c of concerts) for (const s of c.composers) (m.get(s) ?? m.set(s, []).get(s)!).push(c);
  return m;
}
