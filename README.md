# 클픽 (ClassicPick) MVP

국내 클래식 공연(기본: 서울·경기·인천, 주요 콘서트홀 우선 노출)의 일정·외부 예매처 링크와, 곡마다 **가장 좋은 하이라이트 구간**을 먼저 들어볼 수 있는 입문자 친화 서비스.
"듣고 나서 고르는 클래식 공연" — 모바일 퍼스트 PWA.

```
classicpick-mvp/
├── README.md        ← 지금 보는 문서
├── .github/workflows/  ci.yml(검증) · sync-concerts.yml(주 2회 KOPIS 자동 수집)
├── docs/            DEPLOY_AND_OPS.md — 배포 · 운영 · SEO 설정 가이드
├── .gitignore       Node · Python · OS · .env 통합
├── data/            마스터 곡 150곡(JSON/CSV) + 목업 공연 12건
├── scripts/         데이터 빌드·검증 (build_master_works.py, build_mock_and_seed.py, validate_data.py, verify_all.sh)
├── supabase/        schema.sql, seed_master_works.sql, seed_mock_concerts.sql
├── tools/           curator.html — 150곡 유튜브 ID·하이라이트 초 입력 도구 (tools/README.md)
├── pipeline/        KOPIS 수집 → 곡목 정규화/매핑(규칙 + LLM) → Supabase 업로드  (자세한 설명: pipeline/README.md)
└── web/             Next.js 15 프론트엔드 MVP  (자세한 설명: web/README.md)
```

## 한눈에 보는 데이터 흐름

```
 KOPIS 오픈API ──fetch_kopis.py──▶ data/raw/kopis_concerts.json
                                         │ (+ data/manual_programs.json 수동 보충)
                         normalize_programs.py  1차 규칙·퍼지 매칭 → 2차 LLM(선택)
                                         │                         └▶ data/processed/pending_works.json (검수 대기)
                                         ▼
                              upload_to_supabase.py ──▶ Supabase (concerts · concert_programs · pending_works)
                                                                   ▲
 data/master_works_150.csv ──import_csv_to_supabase.py ───────────┘ master_works (영상 ID·구간 입력)
                                                                   │  anon 키 · RLS 읽기 전용
                                                                   ▼
                                                      web/ (Next.js)  ←─ 환경변수가 없으면 data/ 목업 JSON 사용
```

## 빠른 시작

### A. 프론트만 바로 보기 (Supabase·API 키 불필요)

```bash
cd web
npm install
npm run dev          # http://localhost:3000
```
`.env.local` 이 없으면 `web/data/` 의 마스터 150곡 + 목업 공연 12건으로 모든 화면이 동작합니다.

### B. Supabase 연결

1. Supabase 프로젝트의 **SQL Editor** 에서 순서대로 실행 (모두 여러 번 실행해도 안전)
   1. `supabase/schema.sql`
   2. `supabase/seed_master_works.sql`
   3. `supabase/seed_mock_concerts.sql` *(개발용 목업. 운영 전 삭제: `delete from concerts where kopis_id like 'MOCK-%';`)*
2. `web/.env.local.example` → `web/.env.local` 로 복사해 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` 입력 (**anon 키만**), dev 서버 재시작.

### C. 실제 공연 데이터 수집

```bash
pip install -r pipeline/requirements.txt
cp pipeline/.env.example pipeline/.env      # KOPIS_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, (선택) LLM 키

python3 pipeline/fetch_kopis.py --from 2026-12-01 --to 2027-02-28   # --scope major|metro|all (기본 metro)
python3 pipeline/normalize_programs.py                  # LLM_PROVIDER=none 이면 규칙 매칭만
python3 pipeline/upload_to_supabase.py --dry-run        # 확인 후
python3 pipeline/upload_to_supabase.py
```
`SUPABASE_SERVICE_ROLE_KEY` 는 서버/로컬 전용입니다. 프론트나 저장소에 넣지 마세요.

### D. 하이라이트 영상 채우기

`data/master_works_150.csv` 의 `youtube_video_id`(URL 붙여넣기 가능), `highlight_start_sec`, `highlight_end_sec`(`1:23` 표기 가능)를 채운 뒤:

```bash
python3 pipeline/import_csv_to_supabase.py --dry-run    # 검증 (start<end, 영상 없이 시간만 있는 경우 등)
python3 pipeline/import_csv_to_supabase.py
```
값이 없으면 빈 칸(null)으로 두세요. 프론트는 null 인 곡에 "유튜브에서 이 구간 찾기" 폴백을 보여주고, 값이 들어온 곡은 곧바로 구간 임베드 재생합니다.
목업 모드에서는 `data/master_works_150.json` 에 직접 채운 뒤 `cd web && npm run sync-data` 로 반영합니다.

## 검증

```bash
bash scripts/verify_all.sh        # Python 문법 · JSON · 데이터 정합성(4,588개 검사) · 파이프라인 테스트 17개
cd web && npm run typecheck && npm run build     # 프론트 (npm install 필요)
```
`scripts/validate_data.py` 는 마스터 JSON ↔ CSV 일치, 목업의 slug 유효성, 시드 SQL 최신 여부, `web/data` 사본 최신 여부까지 확인합니다.
데이터를 고친 뒤에는 `python3 scripts/build_mock_and_seed.py` → `cd web && npm run sync-data` 순서로 산출물을 갱신하세요.
(`python3 scripts/build_master_works.py --sync` 는 JSON/CSV 형식을 정규화한 뒤 위 두 단계를 한 번에 실행합니다.)

### 분위기 태그 · 30초 탐색 (`/discover`)

- 곡마다 `mood_tags`(1~3개)가 있습니다. 표준 태그 7종: `웅장한`, `서정적·감동`, `드라마틱·비장한`, `경쾌·화려한`, `몽환·신비`, `영화 OST 같은`, `차분·위로`. 정의는 `pipeline/common.py` 한 곳이며 `schema.sql`, `web/src/lib/mood.ts` 와 `validate_data.py` 가 일치 여부를 검사합니다.
- 태그는 `data/mood_tags.json`(slug → 태그)에서 관리하고, `build_master_works.py` 가 비어 있는 곡에만 채웁니다(영상 ID·구간은 건드리지 않음, `--force-mood` 로 덮어쓰기).
- `/discover` 탭: 분위기 칩 + "예정 공연 있는 곡만" 토글 + 셔플 카드(스와이프·버튼·← → 키). 카드 하단에서 그 곡이 들어간 예정 공연으로 이동합니다.

## 설계 메모

- **마스터 DB가 기준**: 공연의 곡목은 `concert_programs.work_id` 로 `master_works` 와 연결되고, 연결이 없으면(`work_id null`) `raw_title` 만으로 폴백 UI 를 그립니다.
- **보수적 매핑**: 작곡가 없이 "교향곡 5번" 처럼만 적힌 곡은 오매핑을 막기 위해 1차 규칙에서 매핑하지 않고 LLM/검수 큐(`pending_works`)로 넘깁니다. LLM 은 카탈로그의 slug 만 고를 수 있고 작곡가·번호가 충돌하면 기각됩니다.
- **RLS**: anon 은 `master_works`·`concerts`·`concert_programs` 읽기만 가능. `pending_works` 는 내부 검수 큐라 service_role 전용입니다.
- **유튜브 약관**: 플레이어 프레임을 숨기지 않고(접힘=썸네일 크기, 펼침=16:9) 공식 IFrame API 로 재생합니다.
- **날짜**: 모든 날짜·D-Day 는 기기 시간대와 무관하게 한국 시간(KST) 기준입니다.
- **수동 보정 보호**: `match_method='manual'` 로 고친 프로그램 행은 재적재 시 덮어쓰지 않습니다.

## 검증 범위와 한계 (솔직하게)

| 확인함 | 확인하지 못함 |
|---|---|
| 로컬 PostgreSQL 16 에서 스키마·시드 2회 실행, 제약조건·RLS·트리거 | 실제 Supabase 프로젝트에서의 실행 |
| 가짜 KOPIS/OpenAI/Gemini/Supabase 서버로 파이프라인 41개 테스트 | **실제 KOPIS API·실제 LLM 호출** (응답 형식은 문서 기준) |
| headless Chrome 에서 실제 컴포넌트 54개 시나리오 + Supabase 모드/폴백 | **`next build` 와 실제 라이브러리 타입 체크** (개발 환경에서 npm 설치 불가) |
| YouTube IFrame API 를 흉내 낸 스텁으로 구간 재생·반복·큐 이동 | 실제 YouTube 재생 (시드의 영상 ID 가 모두 null) |

KOPIS 소개글(`sty`)에 곡목이 없거나 포스터 이미지로만 제공되는 공연이 많습니다. 이런 공연은 `data/manual_programs.json`(`{"공연ID": "곡목 줄바꿈 텍스트"}`)으로 보충하세요.
목업 공연·연주자·가격·예매 링크는 모두 가상의 값입니다.

## 다음 단계 아이디어

- 마스터 곡의 영상 ID·구간 채우기 (재생 품질의 핵심, 가장 먼저 할 일)
- 매일 수집 → 정규화 → 업로드 자동화(스케줄러), `pending_works` 검수 화면
- 로그인(Supabase Auth) 후 예습함 서버 동기화, 공연 알림


## 수집 범위 · 예매처 · 이미지 곡목(Vision)

- `KOPIS_SCOPE`(또는 `--scope`): `major`=전국 주요 콘서트홀만, `metro`=서울·경기·인천 전체 클래식(기본), `all`=전국. 지역은 `region`, 주요 홀 여부는 `is_major_hall` 로 저장됩니다.
- KOPIS `relates` 의 모든 예매처(NOL 티켓·예스24·티켓링크·공연장 공식 등)는 `booking_links` 로 정리되어 상세 화면의 버튼으로 새 탭에서 열립니다. 자체 예매는 없습니다.
- 곡목이 이미지로만 있는 공연은 `--enable-vision`(또는 `ENABLE_VISION_OCR=true`)일 때만 상세 이미지(최대 3장)를 Vision 모델로 읽습니다. 캐시·DB 중복 건너뛰기·실행당 상한(`VISION_MAX_CONCERTS`)으로 비용을 제한합니다.
- 기존 DB 는 `supabase/schema.sql` 의 업그레이드 블록(ALTER ... IF NOT EXISTS)을 한 번 다시 실행하세요.
