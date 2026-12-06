// 1~2단계 데이터(master_works_150.json / mock_concerts.json / supabase/schema.sql)와 1:1 호환되는 도메인 타입

export type Category = "SYMPHONY" | "CONCERTO" | "ORCHESTRAL";
export type Instrument =
  | "PIANO"
  | "VIOLIN"
  | "CELLO"
  | "VIOLIN_CELLO"
  | "CLARINET"
  | "GUITAR"
  | "TRUMPET"
  | "HORN"
  | "FLUTE"
  | "OBOE"
  | "VIOLA"
  | "HARP"
  | "ORGAN"
  | "OTHER";

/** master_works 한 행 (Step 1 JSON 과 동일. Supabase 에서 오면 id 가 추가로 존재) */
export interface MasterWork {
  id?: string;
  slug: string;
  composer_ko: string;
  composer_en: string;
  title_ko: string;
  title_en: string;
  aliases: string[];
  category: Category;
  instrument: Instrument | null;
  highlight_label: string;
  highlight_cue_guide: string;
  one_line_note: string;
  /** 입문자용 분위기 태그 (표준 7종 중 1~3개, lib/mood.ts). 구버전 DB 에는 없을 수 있어 로더가 [] 로 보정 */
  mood_tags: string[];
  youtube_search_query: string;
  youtube_video_id: string | null;
  highlight_start_sec: number | null;
  highlight_end_sec: number | null;
}

export interface Performer {
  name: string;
  role: string | null;
}

export interface BookingLink {
  provider: string;
  url: string;
}

/** concert_programs 한 행 + 조인된 마스터 곡 (work === null 이면 미매핑 곡) */
export interface Program {
  order_index: number;
  raw_title: string;
  work: MasterWork | null;
  match_confidence: number | null;
  match_method: string | null;
}

export interface Concert {
  /** Supabase: concerts.id(uuid) / 목업: kopis_id. 라우트 /concerts/[id] 에 사용 */
  id: string;
  kopis_id: string;
  title: string;
  venue: string;
  /** 지역(시도 약칭: 서울, 경기, 부산 …). 모르면 null */
  region: string | null;
  /** 국내 주요 클래식 전용홀 여부 */
  is_major_hall: boolean;
  /** ISO 8601 (+09:00) */
  concert_date: string;
  run_end_date: string | null;
  performers: Performer[];
  poster_url: string | null;
  price_info: string | null;
  /** 외부 예매처 아웃링크 (자체 예매 없음) */
  booking_links: BookingLink[];
  programs: Program[];
  /** 제목·곡목에서 확인된 작곡가 slug (data/composers.json). 모르면 [] */
  composers: string[];
}

export type CatalogSource = "supabase" | "live" | "mock";

export interface Catalog {
  concerts: Concert[];
  /** 클래식 전용 기준에서 빠진 공연과 사유 (/excluded 에서 점검용) */
  hidden?: { concert: Concert; why: string }[];
  source: CatalogSource;
  /** Supabase 설정이 있었지만 조회에 실패해 목업으로 대체된 경우의 사유 */
  fallbackReason?: string;
}

/** 미니 플레이어 큐의 한 곡 */
export interface Track {
  key: string;
  concertId: string;
  concertTitle: string;
  work: MasterWork;
}

// ---- 원본(raw) 형태 ---------------------------------------------------------

export interface RawMockProgram {
  order_index: number;
  raw_title: string;
  work_slug: string | null;
  work_id: string | null;
  match_confidence: number | null;
  match_method: string | null;
}

export interface RawMockConcert {
  kopis_id: string;
  title: string;
  venue: string;
  region?: string | null;
  is_major_hall?: boolean;
  concert_date: string;
  run_end_date: string | null;
  performers: Performer[];
  poster_url: string | null;
  price_info: string | null;
  booking_links: BookingLink[];
  raw_program_text?: string | null;
  composers?: string[];
  programs: RawMockProgram[];
}

export interface RawMockFile {
  concerts: RawMockConcert[];
}

/** PostgREST: concerts?select=*,concert_programs(*,master_works(*)) 응답 한 행 */
export interface RawSupabaseProgram {
  order_index: number;
  raw_title: string;
  work_id: string | null;
  match_confidence: number | null;
  match_method: string | null;
  master_works: MasterWork | MasterWork[] | null;
}

export interface RawSupabaseConcert {
  id: string;
  kopis_id: string;
  title: string;
  venue: string;
  /** 컬럼 추가 전 DB 에서는 undefined */
  region?: string | null;
  is_major_hall?: boolean;
  concert_date: string;
  run_end_date: string | null;
  performers: unknown;
  poster_url: string | null;
  price_info: string | null;
  booking_links: unknown;
  concert_programs: RawSupabaseProgram[] | null;
}
