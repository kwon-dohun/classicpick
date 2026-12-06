-- =====================================================================
-- ClassicPick (클픽) - Step 2: Supabase / PostgreSQL schema
--
-- 실행 방법: Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣어 실행
-- (여러 번 실행해도 안전하도록 IF NOT EXISTS / DROP ... IF EXISTS 사용)
--
-- 1단계 data/master_works_150.json 과 1:1 호환:
--   slug, composer_ko, composer_en, title_ko, title_en, aliases, category,
--   instrument, highlight_label, highlight_cue_guide, one_line_note, mood_tags,
--   youtube_search_query, youtube_video_id, highlight_start_sec, highlight_end_sec
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. 공통: updated_at 자동 갱신 트리거 함수
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. master_works : 클래식 마스터 곡 DB (1단계 JSON 스키마와 1:1)
-- ---------------------------------------------------------------------
create table if not exists public.master_works (
  id                    uuid        primary key default gen_random_uuid(),
  slug                  text        not null unique,
  composer_ko           text        not null,
  composer_en           text        not null,
  title_ko              text        not null,
  title_en              text        not null,
  aliases               text[]      not null default '{}',
  category              text        not null,
  instrument            text,
  highlight_label       text        not null,
  highlight_cue_guide   text        not null,
  one_line_note         text        not null,
  mood_tags             text[]      not null default '{}',
  youtube_search_query  text        not null,
  youtube_video_id      text,
  highlight_start_sec   integer,
  highlight_end_sec     integer,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  constraint master_works_slug_format
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint master_works_category_check
    check (category in ('SYMPHONY', 'CONCERTO', 'ORCHESTRAL')),
  -- 협주곡만 instrument 값을 가지며, 교향곡/관현악은 NULL
  constraint master_works_instrument_rule
    check (
      (category = 'CONCERTO' and instrument is not null)
      or (category <> 'CONCERTO' and instrument is null)
    ),
  constraint master_works_instrument_values
    check (
      instrument is null
      or instrument in ('PIANO', 'VIOLIN', 'CELLO', 'VIOLIN_CELLO', 'CLARINET', 'GUITAR',
                        'TRUMPET', 'HORN', 'FLUTE', 'OBOE', 'VIOLA', 'HARP', 'ORGAN', 'OTHER')
    ),
  constraint master_works_aliases_min
    check (cardinality(aliases) >= 4),
  constraint master_works_note_length
    check (char_length(one_line_note) <= 40),
  constraint master_works_youtube_id_format
    check (youtube_video_id is null or youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  -- 시작/종료 초는 둘 다 NULL이거나 둘 다 값이 있어야 하고, 시작 < 종료
  constraint master_works_highlight_range
    check (
      (highlight_start_sec is null and highlight_end_sec is null)
      or (
        highlight_start_sec is not null
        and highlight_end_sec is not null
        and highlight_start_sec >= 0
        and highlight_start_sec < highlight_end_sec
      )
    ),
  -- 구간이 있으면 영상 ID도 있어야 함
  constraint master_works_highlight_requires_video
    check (highlight_start_sec is null or youtube_video_id is not null)
);

comment on table public.master_works is '클래식 마스터 곡 DB (교향곡/협주곡/관현악 150곡). 1단계 JSON과 1:1.';
comment on column public.master_works.aliases is '공연장마다 다른 표기를 매핑하기 위한 별칭 (최소 4개)';
comment on column public.master_works.instrument is '협주곡일 때만 악기명 (PIANO, VIOLIN, CELLO, VIOLIN_CELLO ...)';
comment on column public.master_works.youtube_video_id is '직접 채워 넣는 11자리 유튜브 영상 ID (미입력 시 NULL)';

-- ---------------------------------------------------------------------
-- 분위기 태그 (/discover 탐색 탭). 이미 master_works 가 만들어진 기존 DB 도 이 블록만 다시 실행하면 업그레이드됩니다.
-- 표준 태그 7종: scripts/validate_data.py 가 pipeline/common.py · web/src/lib/mood.ts 와 일치하는지 검사합니다.
-- (곡당 1~3개는 데이터 검증 단계에서 보장하고, DB 는 "표준 태그만, 최대 3개"를 강제합니다)
-- ---------------------------------------------------------------------
alter table public.master_works add column if not exists mood_tags text[] not null default '{}';
alter table public.master_works drop constraint if exists master_works_mood_tags_values;
alter table public.master_works add constraint master_works_mood_tags_values
  check (
    cardinality(mood_tags) <= 3
    and mood_tags <@ array['웅장한', '서정적·감동', '드라마틱·비장한', '경쾌·화려한', '몽환·신비', '영화 OST 같은', '차분·위로']::text[]
  );
comment on column public.master_works.mood_tags is '입문자용 분위기 태그 (표준 7종 중 곡당 1~3개)';
create index if not exists master_works_mood_tags_gin_idx on public.master_works using gin (mood_tags);

create index if not exists master_works_aliases_gin_idx on public.master_works using gin (aliases);
create index if not exists master_works_category_idx    on public.master_works (category);
create index if not exists master_works_composer_en_idx on public.master_works (composer_en);
create index if not exists master_works_playable_idx    on public.master_works (slug) where youtube_video_id is not null;

drop trigger if exists trg_master_works_updated_at on public.master_works;
create trigger trg_master_works_updated_at
  before update on public.master_works
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 2. concerts : 공연 일정
-- ---------------------------------------------------------------------
create table if not exists public.concerts (
  id               uuid        primary key default gen_random_uuid(),
  kopis_id         text        not null unique,          -- KOPIS mt20id (목업은 MOCK-0001 형식)
  title            text        not null,
  venue            text        not null,                 -- 공연장 표시명 (예: '예술의전당 콘서트홀', '롯데콘서트홀', '세종문화회관 대극장')
  region           text,                                 -- 지역 (KOPIS area 정규화: '서울', '경기', '부산' …). 모르면 null
  is_major_hall    boolean     not null default false,   -- 국내 주요 클래식 전용홀 여부 (fetch_kopis.py 가 판별)
  concert_date     timestamptz not null,                 -- 공연(시작) 일시
  run_end_date     date,                                 -- 여러 날 공연일 때 마지막 날짜
  performers       jsonb       not null default '[]'::jsonb,   -- [{"name": "...", "role": "지휘"}]
  poster_url       text,
  price_info       text,
  booking_links    jsonb       not null default '[]'::jsonb,   -- [{"provider": "...", "url": "..."}]
  raw_program_text text,                                 -- 수집한 비정형 프로그램 원문 (재매핑용)
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint concerts_performers_is_array    check (jsonb_typeof(performers) = 'array'),
  constraint concerts_booking_links_is_array check (jsonb_typeof(booking_links) = 'array')
);

comment on table public.concerts is '공연 일정 (KOPIS 수집 또는 목업)';

-- [업그레이드] concerts 테이블이 이미 있는 DB 에서도 이 파일을 다시 실행하면 새 컬럼이 추가됩니다. (여러 번 실행해도 안전)
alter table public.concerts add column if not exists region        text;
alter table public.concerts add column if not exists is_major_hall boolean not null default false;
comment on column public.concerts.region        is '지역(시도 약칭): 서울, 경기, 인천, 부산 …';
comment on column public.concerts.is_major_hall is '국내 주요 클래식 전용홀 여부';
-- 기존 목업/수집 데이터 보정: 예술의전당·롯데콘서트홀은 주요 콘서트홀, 지역은 서울
update public.concerts set is_major_hall = true
 where is_major_hall = false and (venue like '예술의전당%' or venue like '롯데콘서트홀%');
update public.concerts set region = '서울'
 where region is null and (venue like '예술의전당%' or venue like '롯데콘서트홀%');

create index if not exists concerts_concert_date_idx       on public.concerts (concert_date);
create index if not exists concerts_venue_concert_date_idx on public.concerts (venue, concert_date);
create index if not exists concerts_region_concert_date_idx on public.concerts (region, concert_date);
create index if not exists concerts_major_concert_date_idx  on public.concerts (concert_date) where is_major_hall;

drop trigger if exists trg_concerts_updated_at on public.concerts;
create trigger trg_concerts_updated_at
  before update on public.concerts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 3. concert_programs : 공연-곡 N:M 매핑
--    work_id 가 NULL 이면 "마스터에 없는 곡" -> 프론트에서 raw_title 로 Fallback 표시
-- ---------------------------------------------------------------------
create table if not exists public.concert_programs (
  id               uuid        primary key default gen_random_uuid(),
  concert_id       uuid        not null references public.concerts (id) on delete cascade,
  work_id          uuid        references public.master_works (id) on delete set null,
  raw_title        text        not null,
  order_index      integer     not null,
  match_confidence numeric(4,3),
  match_method     text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint concert_programs_order_positive check (order_index >= 1),
  constraint concert_programs_confidence_range
    check (match_confidence is null or (match_confidence >= 0 and match_confidence <= 1)),
  constraint concert_programs_method_values
    check (match_method is null
           or match_method in ('exact', 'opus', 'number', 'contains', 'subset', 'fuzzy', 'llm', 'manual')),
  constraint concert_programs_unique_order unique (concert_id, order_index)
);

comment on table public.concert_programs is '공연 프로그램(연주곡) 목록. work_id NULL = 미매핑 곡(raw_title만 존재)';

create index if not exists concert_programs_concert_idx on public.concert_programs (concert_id, order_index);
create index if not exists concert_programs_work_idx    on public.concert_programs (work_id) where work_id is not null;

drop trigger if exists trg_concert_programs_updated_at on public.concert_programs;
create trigger trg_concert_programs_updated_at
  before update on public.concert_programs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. pending_works : 자동 매핑 실패 곡 검수 큐 (내부용)
-- ---------------------------------------------------------------------
create table if not exists public.pending_works (
  id                 uuid        primary key default gen_random_uuid(),
  raw_title          text        not null,
  concert_id         uuid        references public.concerts (id) on delete cascade,
  order_index        integer,
  suggested_composer text,
  status             text        not null default 'PENDING',
  resolved_work_id   uuid        references public.master_works (id) on delete set null,
  reviewer_note      text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),

  constraint pending_works_status_values
    check (status in ('PENDING', 'APPROVED', 'REJECTED', 'MAPPED')),
  constraint pending_works_unique_item unique (concert_id, raw_title)
);

comment on table public.pending_works is '자동 매핑 실패 곡 검수 큐. 공개 노출하지 않음(service_role 전용).';

create index if not exists pending_works_status_idx  on public.pending_works (status);
create index if not exists pending_works_concert_idx on public.pending_works (concert_id);

drop trigger if exists trg_pending_works_updated_at on public.pending_works;
create trigger trg_pending_works_updated_at
  before update on public.pending_works
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 5. 권한 + RLS
--    - master_works / concerts / concert_programs : 누구나 SELECT, 쓰기는 service_role 전용
--    - pending_works : 내부 검수 큐라 공개 SELECT 없음 (service_role 전용)
--    (service_role 은 RLS를 우회하지만, 의도를 명시하기 위해 정책도 선언)
-- ---------------------------------------------------------------------
alter table public.master_works     enable row level security;
alter table public.concerts         enable row level security;
alter table public.concert_programs enable row level security;
alter table public.pending_works    enable row level security;

revoke all on public.master_works, public.concerts, public.concert_programs, public.pending_works
  from anon, authenticated;
grant select on public.master_works, public.concerts, public.concert_programs
  to anon, authenticated;
grant all on public.master_works, public.concerts, public.concert_programs, public.pending_works
  to service_role;

-- master_works
drop policy if exists "master_works public read"  on public.master_works;
drop policy if exists "master_works service write" on public.master_works;
create policy "master_works public read"
  on public.master_works for select to anon, authenticated using (true);
create policy "master_works service write"
  on public.master_works for all to service_role using (true) with check (true);

-- concerts
drop policy if exists "concerts public read"  on public.concerts;
drop policy if exists "concerts service write" on public.concerts;
create policy "concerts public read"
  on public.concerts for select to anon, authenticated using (true);
create policy "concerts service write"
  on public.concerts for all to service_role using (true) with check (true);

-- concert_programs
drop policy if exists "concert_programs public read"  on public.concert_programs;
drop policy if exists "concert_programs service write" on public.concert_programs;
create policy "concert_programs public read"
  on public.concert_programs for select to anon, authenticated using (true);
create policy "concert_programs service write"
  on public.concert_programs for all to service_role using (true) with check (true);

-- pending_works (공개 읽기 정책 없음)
drop policy if exists "pending_works service all" on public.pending_works;
create policy "pending_works service all"
  on public.pending_works for all to service_role using (true) with check (true);
