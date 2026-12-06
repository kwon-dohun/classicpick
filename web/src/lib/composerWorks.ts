import masters from "../../data/master_works_150.json";
import { CATEGORY_LABEL, CATEGORY_ORDER } from "@/lib/format";
import type { Composer } from "@/lib/composers";
import type { Concert, MasterWork } from "@/types/domain";

const WORKS = masters as unknown as MasterWork[];

/** 작곡가의 하이라이트가 있는 곡. 예정 공연에 많이 올라온 곡이 먼저 (= 지금 들을 가치가 큰 곡) */
export function worksOfComposer(c: Composer, concerts: Concert[]): MasterWork[] {
  const count = new Map<string, number>();
  for (const k of concerts) for (const p of k.programs) if (p.work) count.set(p.work.slug, (count.get(p.work.slug) ?? 0) + 1);
  // 소개 문장이 "교향곡 5번"처럼 콕 집은 곡은 맨 앞으로
  const rank = (w: MasterWork) => {
    const key = w.title_ko.match(/^\S+ \d+번/)?.[0];
    return (key && c.intro_ko.includes(key) ? 1000 : 0) + (count.get(w.slug) ?? 0);
  };
  return WORKS.filter((w) => w.composer_en === c.name_full_en && w.youtube_video_id)
    .sort((a, b) => rank(b) - rank(a));
}

/** 장르별 곡 수 문구: "교향곡 9 · 협주곡 5" */
export function genreSummary(works: MasterWork[]): string {
  return CATEGORY_ORDER.map((k) => [CATEGORY_LABEL[k], works.filter((w) => w.category === k).length] as const)
    .filter(([, n]) => n)
    .map(([l, n]) => `${l} ${n}`)
    .join(" · ");
}

export function eraOf(born: number): string {
  if (born < 1685) return "바로크 이전";
  if (born < 1730) return "바로크";
  if (born < 1780) return "고전주의";
  if (born < 1850) return "낭만주의";
  if (born < 1880) return "후기 낭만·국민악파";
  return "20세기";
}

/** 널리 알려진 작품 규모 (검증 가능한 대표 수치만) */
export const FACTS: Record<string, string[]> = {
  beethoven: ["교향곡 9곡", "피아노 소나타 32곡", "피아노 협주곡 5곡", "현악 사중주 16곡"],
  mozart: ["교향곡 41곡", "피아노 협주곡 27곡", "오페라 20여 편"],
  haydn: ["교향곡 104곡", "현악 사중주 60여 곡"],
  schubert: ["가곡 600여 곡", "교향곡 8곡(미완성 포함 번호 교향곡)", "피아노 소나타 20여 곡"],
  brahms: ["교향곡 4곡", "피아노 협주곡 2곡", "헝가리 무곡 21곡"],
  tchaikovsky: ["교향곡 6곡", "발레 3편(백조의 호수·잠자는 숲속의 미녀·호두까기 인형)", "오페라 10편"],
  mahler: ["교향곡 9곡 완성 + 10번 미완성", "가곡집 다수"],
  dvorak: ["교향곡 9곡", "슬라브 무곡 16곡", "오페라 10편"],
  chopin: ["녹턴 21곡", "에튀드 27곡", "피아노 협주곡 2곡", "발라드 4곡"],
  rachmaninoff: ["교향곡 3곡", "피아노 협주곡 4곡"],
  shostakovich: ["교향곡 15곡", "현악 사중주 15곡"],
  sibelius: ["교향곡 7곡"],
  prokofiev: ["교향곡 7곡", "피아노 협주곡 5곡", "피아노 소나타 9곡"],
  mendelssohn: ["교향곡 5곡(번호 기준)", "무언가 48곡"],
  schumann: ["교향곡 4곡", "피아노 협주곡 1곡"],
  bruckner: ["교향곡 9곡(번호 기준)"],
  verdi: ["오페라 약 28편"],
  vivaldi: ["협주곡 500여 곡"],
  bach: ["브란덴부르크 협주곡 6곡", "무반주 첼로 모음곡 6곡", "평균율 클라비어곡집 2권(48곡)"],
  handel: ["오페라 40여 편", "오라토리오 《메시아》"],
};
