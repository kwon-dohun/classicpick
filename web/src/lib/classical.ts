import type { Concert } from "@/types/domain";

/** 클래식 전용 앱의 범위 기준 (2026-12 합의):
 *  - 클래식 작곡가 곡이 하나라도 있으면 포함 (영화음악·어린이 공연도 클래식 곡이 섞이면 포함)
 *  - 곡목이 없으면 제목으로 판단: 제외 키워드가 있으면 제외, 클래식 키워드가 있으면 포함
 *  - 국악·판소리·뮤지컬·가요는 곡이 섞여도 제외. 현대 창작 클래식(작곡)은 포함 */
const HARD_OUT = /국악|판소리|창극|가야금|해금|대금|농악|트로트|가요|k-?pop|뮤지컬/i;
const SOFT_OUT = /OST|영화|지브리|디즈니|애니|재패니메이션|게임|재즈|jazz|팝스|시네마|뉴에이지|캐롤|캐럴|대중음악|진격의 거인|소녀전선|동방프로젝트|명일방주|원신|키즈|어린이|가족|동화|패밀리|kids/i;
const CLASSICAL_IN = /교향|필하모닉|필하모니|심포니|오케스트라|시향|챔버|앙상블|리사이틀|독주|실내악|사중주|오중주|삼중주|이중주|트리오|콰르텟|듀오|합창|콰이어|코러스|성악|오페라|아리아|가곡|독창|콩쿠르|협주|피아노|바이올린|비올라|첼로|플루트|오보에|클라리넷|바순|호른|트럼펫|트롬본|하프|오르간|기타|클래식|작곡|칸타타|하우스콘서트|음악제|테너|소프라노|바리톤|메조|연주회|음악회|recital|philharmonic|symphony|orchestra|quartet|trio|choir/i;

export interface Verdict {
  ok: boolean;
  why: string;
}

export function classicalVerdict(c: Concert): Verdict {
  const hard = c.title.match(HARD_OUT);
  if (hard) return { ok: false, why: `제외 키워드: ${hard[0]}` };
  if (c.composers.length > 0 || c.programs.some((p) => p.work)) return { ok: true, why: "클래식 작곡가 곡 있음" };
  const soft = c.title.match(SOFT_OUT);
  if (soft) return { ok: false, why: `제외 키워드: ${soft[0]} (클래식 곡 없음)` };
  const keep = c.title.match(CLASSICAL_IN);
  if (keep) return { ok: true, why: `클래식 키워드: ${keep[0]}` };
  return { ok: false, why: "클래식 근거 없음" };
}

/** 클래식만 남기고, 빠진 공연은 사유와 함께 따로 돌려준다 */
export function splitClassical(concerts: Concert[]): { kept: Concert[]; hidden: { concert: Concert; why: string }[] } {
  const kept: Concert[] = [];
  const hidden: { concert: Concert; why: string }[] = [];
  for (const concert of concerts) {
    const v = classicalVerdict(concert);
    if (v.ok) kept.push(concert);
    else hidden.push({ concert, why: v.why });
  }
  return { kept, hidden };
}
