import type { Program } from "@/types/domain";

const HANGUL = /[가-힣]/;
const LATIN = /[A-Za-z]/;
const nums = (s: string) => new Set(s.match(/\d+/g) ?? []);
const subset = (a: Set<string>, b: Set<string>) => a.size > 0 && [...a].every((x) => b.has(x));

/**
 * 공연 정보에 같은 곡이 한글 줄 + 영문 줄로 두 번 적힌 경우의 중복을 걷어 낸다.
 * 1) 바로 앞 곡과 같은 마스터 곡에 매핑된 줄은 버린다.
 * 2) "한글 줄 → 영문 줄" 쌍이 반복되고(번호가 서로 대응하는 쌍이 2개 이상, 쌍의 절반 이상),
 *    영문 줄만 있는 곡이 섞인 일반 곡목(독창회 등)은 건드리지 않는다.
 */
export function dedupePrograms(programs: Program[]): Program[] {
  const pair = (i: number) =>
    i + 1 < programs.length && HANGUL.test(programs[i].raw_title) && !HANGUL.test(programs[i + 1].raw_title) && LATIN.test(programs[i + 1].raw_title);
  const strong = (i: number) => {
    const a = nums(programs[i].raw_title);
    const b = nums(programs[i + 1].raw_title);
    return subset(a, b) || subset(b, a);
  };
  let pairs = 0;
  let strongs = 0;
  for (let i = 0; i < programs.length; i++) if (pair(i)) { pairs++; if (strong(i)) strongs++; }
  const doubled = strongs >= 2 && strongs * 2 >= pairs;

  const drop = new Set<number>();
  for (let i = 0; i < programs.length; i++) {
    if (doubled && pair(i) && !drop.has(i)) drop.add(i + 1);
    const w = programs[i].work;
    if (i > 0 && w && programs[i - 1].work?.slug === w.slug) drop.add(i);
  }
  // 화면 번호가 1,3,5…로 건너뛰지 않도록 순번을 다시 매긴다
  return drop.size ? programs.filter((_, i) => !drop.has(i)).map((p, i) => ({ ...p, order_index: i + 1 })) : programs;
}
