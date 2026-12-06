// 입문자용 표준 분위기 태그 7종.
// pipeline/common.py 의 MOOD_TAGS, supabase/schema.sql 의 master_works_mood_tags_values 와 항상 같아야 하며
// scripts/validate_data.py 가 일치 여부를 검사합니다. (아래 배열 형식을 바꾸면 검사 정규식도 같이 고치세요)
export const MOOD_TAGS = [
  "웅장한",
  "서정적·감동",
  "드라마틱·비장한",
  "경쾌·화려한",
  "몽환·신비",
  "영화 OST 같은",
  "차분·위로",
] as const;

export type MoodTag = (typeof MOOD_TAGS)[number];

export function isMoodTag(v: string): v is MoodTag {
  return (MOOD_TAGS as readonly string[]).includes(v);
}

/** 카드 상단 빛번짐 색 (태그별 포인트 컬러) */
export const MOOD_ACCENT: Record<MoodTag, string> = {
  "웅장한": "#c19a4f",
  "서정적·감동": "#d4738b",
  "드라마틱·비장한": "#a1294f",
  "경쾌·화려한": "#e8b73f",
  "몽환·신비": "#7f6fc0",
  "영화 OST 같은": "#3f9aa0",
  "차분·위로": "#6d9c83",
};

/** 곡의 표준 태그만, 표시 순서(데이터 순서) 그대로 */
export function moodTagsOf(work: { mood_tags?: string[] | null }): MoodTag[] {
  return (work.mood_tags ?? []).filter(isMoodTag);
}
