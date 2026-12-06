import type { Category, Concert, Instrument, Performer } from "@/types/domain";

export const KST = "Asia/Seoul";

export const CATEGORY_LABEL: Record<Category, string> = {
  SYMPHONY: "교향곡",
  CONCERTO: "협주곡",
  ORCHESTRAL: "관현악",
};

export const CATEGORY_ORDER: Category[] = ["SYMPHONY", "CONCERTO", "ORCHESTRAL"];

export const INSTRUMENT_LABEL: Record<Instrument, string> = {
  PIANO: "피아노",
  VIOLIN: "바이올린",
  CELLO: "첼로",
  VIOLIN_CELLO: "바이올린·첼로",
  CLARINET: "클라리넷",
  GUITAR: "기타",
  TRUMPET: "트럼펫",
  HORN: "호른",
  FLUTE: "플루트",
  OBOE: "오보에",
  VIOLA: "비올라",
  HARP: "하프",
  ORGAN: "오르간",
  OTHER: "기타 악기",
};

export function instrumentLabel(i: string): string {
  return (INSTRUMENT_LABEL as Record<string, string>)[i] ?? i;
}

export function venueShort(venue: string): string {
  if (venue.startsWith("예술의전당")) return "예술의전당";
  return venue;
}

const partsFormatter = new Intl.DateTimeFormat("ko-KR", {
  timeZone: KST,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export interface KstParts {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: number;
  minute: number;
}

/** 기기 시간대와 무관하게 항상 한국 시간 기준으로 분해 */
export function kstParts(input: Date | string): KstParts {
  const d = typeof input === "string" ? new Date(input) : input;
  const out: Record<string, string> = {};
  for (const p of partsFormatter.formatToParts(d)) out[p.type] = p.value;
  return {
    year: Number(out.year),
    month: Number(out.month),
    day: Number(out.day),
    weekday: out.weekday ?? "",
    hour: Number(out.hour),
    minute: Number(out.minute),
  };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "2026.12" — 월 필터 키 */
export function monthKey(iso: string): string {
  const p = kstParts(iso);
  return `${p.year}.${pad2(p.month)}`;
}

/** "2026.12.12 (토) 19:30" */
export function formatDateTime(iso: string): string {
  const p = kstParts(iso);
  return `${p.year}.${pad2(p.month)}.${pad2(p.day)} (${p.weekday}) ${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** "12.12 (토)" */
export function formatDateCompact(iso: string): string {
  const p = kstParts(iso);
  return `${pad2(p.month)}.${pad2(p.day)} (${p.weekday})`;
}

export function formatTime(iso: string): string {
  const p = kstParts(iso);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** "YYYY-MM-DD" 같은 날짜 문자열을 "2026.12.21" 로 */
export function formatYmd(ymd: string): string {
  return ymd.slice(0, 10).replace(/-/g, ".");
}

export function dayNumber(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000);
}

export type DdayKind = "upcoming" | "today" | "running" | "past";

export interface DdayInfo {
  /** 오늘 기준 남은 일수 (지났으면 음수) */
  days: number;
  kind: DdayKind;
  label: string;
}

/** 한국 날짜 기준 D-Day. run_end_date 가 있으면 기간 중 "공연 중" 으로 표시 */
export function ddayInfo(concert: Pick<Concert, "concert_date" | "run_end_date">, now: Date = new Date()): DdayInfo {
  const n = kstParts(now);
  const today = dayNumber(n.year, n.month, n.day);
  const s = kstParts(concert.concert_date);
  const start = dayNumber(s.year, s.month, s.day);
  const days = start - today;
  if (days > 0) return { days, kind: "upcoming", label: `D-${days}` };
  if (days === 0) return { days, kind: "today", label: "D-DAY" };
  if (concert.run_end_date) {
    const [y, m, d] = concert.run_end_date.slice(0, 10).split("-").map(Number);
    if (y && m && d && dayNumber(y, m, d) >= today) return { days, kind: "running", label: "공연 중" };
  }
  return { days, kind: "past", label: "종료" };
}

/** "루트비히 판 베토벤" -> "베토벤" */
export function shortComposer(composerKo: string): string {
  const tokens = composerKo.trim().split(/\s+/);
  return tokens[tokens.length - 1] ?? composerKo;
}

const GROUP_ROLE = /오케스트라|합창|필하모닉|교향악단|챔버|앙상블|악단/;

/** 카드용 한 줄 요약: "지휘 한도윤 · 소프라노 윤서아 외 4" */
export function performersSummary(performers: Performer[], max = 2): string {
  if (performers.length === 0) return "";
  const solos = performers.filter((p) => !(p.role && GROUP_ROLE.test(p.role)));
  const groups = performers.filter((p) => p.role && GROUP_ROLE.test(p.role));
  const ordered = [...solos, ...groups];
  const fmt = (p: Performer) => (p.role ? `${p.role} ${p.name}` : p.name);
  const head = ordered.slice(0, max).map(fmt).join(" · ");
  const rest = ordered.length - max;
  return rest > 0 ? `${head} 외 ${rest}` : head;
}

/** "R석 100,000원, S석 70,000원" / "A / B" / 줄바꿈 -> 항목 배열 */
export function splitPrice(info: string | null): string[] {
  if (!info) return [];
  return info
    .split(/\s*\/\s*|\r?\n|,\s*(?=[가-힣A-Za-z]+\s*석)/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function safeUrl(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** "R석 150,000원 / S석 110,000원" -> "150,000원부터" (가장 싼 금액). 금액이 없으면 null, 무료는 "무료" */
export function priceFrom(info: string | null): string | null {
  if (!info) return null;
  const won = [...info.matchAll(/([\d,]+)\s*원/g)].map((m) => Number(m[1].replace(/,/g, ""))).filter((n) => n > 0);
  if (won.length === 0) return /무료/.test(info) ? "무료" : null;
  const min = Math.min(...won);
  return `${min.toLocaleString("ko-KR")}원${won.length > 1 && Math.max(...won) !== min ? "부터" : ""}`;
}

export const MONTH_EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** KOPIS 포스터 등 http 주소를 https 로 (https 페이지에서 혼합 콘텐츠로 막히지 않게) */
export const secureUrl = (u: string | null): string | null => (u ? u.replace(/^http:\/\//i, "https://") : null);
