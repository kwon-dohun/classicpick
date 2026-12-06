# ClassicPick 2단계 — Supabase 스키마 · 목업 공연 · 수집/매핑 파이프라인

이 문서는 모노레포(`classicpick-mvp/`)의 `pipeline/` 설명입니다. 전체 구조는 루트 `README.md` 참고.

```
classicpick-mvp/
├─ supabase/   schema.sql, seed_master_works.sql, seed_mock_concerts.sql
├─ data/       master_works_150.json/.csv(mood_tags 포함), mock_concerts.json, manual_programs.json(선택)
├─ scripts/    build_master_works.py, build_mock_and_seed.py, validate_data.py, verify_all.sh
└─ pipeline/   fetch_kopis.py · normalize_programs.py · import_csv_to_supabase.py · upload_to_supabase.py
```

## 1. Supabase 준비 (SQL Editor에서 순서대로)

1. `supabase/schema.sql`
2. `supabase/seed_master_works.sql`
3. `supabase/seed_mock_concerts.sql` (프론트 개발용 목업, 운영 전 삭제 가능: `delete from concerts where kopis_id like 'MOCK-%';`)

세 파일 모두 여러 번 실행해도 안전합니다(멱등).

## 2. 환경 설정

```bash
cd pipeline
pip install -r requirements.txt
cp .env.example .env     # 값 채우기
```

| 변수 | 설명 |
|---|---|
| `KOPIS_API_KEY` | KOPIS 오픈API 인증키 (kopis.or.kr 신청) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | 프로젝트 URL / service_role 키 (서버 전용, 프론트에 노출 금지) |
| `LLM_PROVIDER` | `none` / `openai` / `gemini` |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | 기본 gpt-4o-mini |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | 기본 gemini-2.5-flash-lite |
| `LLM_MIN_CONFIDENCE` | LLM 결과 채택 하한 (기본 0.75) |

## 3. 실행 순서 (프로젝트 루트에서)

```bash
# ① KOPIS 수집 (31일 제한 때문에 30일 단위로 자동 분할)
python pipeline/fetch_kopis.py --from 2026-12-01 --to 2027-02-28
#   -> data/raw/kopis_concerts.json

# ② 곡목 정규화 + 마스터 매핑 (1차 규칙/퍼지 → 2차 LLM)
python pipeline/normalize_programs.py            # LLM_PROVIDER 에 따라 2차 수행
python pipeline/normalize_programs.py --no-llm   # 규칙 매칭만
#   -> data/processed/concert_programs.json, data/processed/pending_works.json

# ③ Supabase 적재
python pipeline/upload_to_supabase.py --dry-run  # 먼저 확인
python pipeline/upload_to_supabase.py
```

마스터 곡 CSV(유튜브 ID/구간을 채운 뒤) 반영:

```bash
python pipeline/import_csv_to_supabase.py --dry-run
python pipeline/import_csv_to_supabase.py
```
- 빈 칸은 `null`, 유튜브 URL을 붙여넣어도 11자리 ID로 자동 변환, `1:23` 같은 시간 표기 허용.
- `start < end`, 시작/종료 둘 다 또는 둘 다 없음, 영상 ID 없이 시간만 있는 경우 등을 검증하고 오류가 있으면 중단(`--skip-invalid`로 오류 행만 제외 가능).

## 4. 곡목 수동 보충 `data/manual_programs.json`

KOPIS 소개글(`sty`)에 곡목이 없거나 포스터 이미지에만 있는 공연이 많습니다. 그런 공연은 아래처럼 직접 넣으면 `normalize_programs.py`가 합쳐서 처리합니다.

```json
{ "PF123456": "브람스: 교향곡 4번 마단조 Op.98\n베토벤: 에그몬트 서곡 Op.84" }
```
(공연 `kopis_id` → 곡목 줄바꿈 텍스트. 파일이 없으면 무시됩니다.)

## 5. 미매핑 곡 검수 흐름

`pending_works`(status `PENDING`)에 쌓인 곡을 확인해 마스터에 추가하거나 매핑합니다.
`APPROVED / REJECTED / MAPPED` 상태와 `resolved_work_id`로 처리 결과를 기록하세요. 프론트에서는 `work_id`가 null인 곡을 `raw_title`만 보여주는 폴백 UI로 렌더링합니다.

## 6. 프론트에서 조회 (PostgREST)

```
GET /rest/v1/concerts?select=*,concert_programs(*,master_works(*))&order=concert_date.asc
```
anon 키로 `master_works`, `concerts`, `concert_programs`는 읽기만 가능합니다.

## 7. 알아둘 점

- `pending_works`는 내부 검수 큐라 **service_role만** 읽고 쓸 수 있습니다(요청안의 "공개 SELECT"에서 의도적으로 제외).
- 요청 외 추가 파일: `upload_to_supabase.py`(파이프라인 결과를 DB에 넣는 단계), `seed_master_works.sql`(목업 FK용 마스터 시드).
- 매핑 정책: 작곡가 정보가 없는 일반 제목("교향곡 5번")은 오매핑 방지를 위해 1차에서 매핑하지 않고 LLM/검수로 넘깁니다. LLM은 카탈로그에 있는 slug만 고를 수 있고 작곡가·번호 충돌 시 기각됩니다.
- 수동 보정(`match_method='manual'`) 행은 재적재 시 덮어쓰지 않습니다.

## 8. 테스트

```bash
python3 -m unittest discover -s pipeline/tests -v
```
가짜 KOPIS / OpenAI / Gemini / Supabase 서버를 로컬에 띄워 네트워크 없이 검증합니다.


## mood_tags 컬럼 (선택)

`master_works_150.csv` 의 `mood_tags` 는 `" | "` 로 구분한 1~3개 표준 태그입니다. 컬럼이 없는 예전 CSV 도 그대로 가져올 수 있으며(경고만 출력), 이때 DB 의 기존 태그는 덮어쓰지 않습니다. 컬럼이 있으면 표준 태그·개수(1~3)·중복을 검증합니다.


## 수집 범위(scope) · Vision 폴백 (Step 8)

| 환경변수 / 옵션 | 설명 |
|---|---|
| `KOPIS_SCOPE` / `--scope` | `major`(전국 주요 홀) · `metro`(서울·경기·인천, 기본) · `all`(전국). CLI 가 환경변수보다 우선 |
| `KOPIS_SIGNGUCODE` | 지정하면 지역 선택을 덮어씀 (예: `11` = 서울만). 기존 `.env` 에 남아 있으면 주의 |
| `KOPIS_MAJOR_HALLS` | 주요 콘서트홀 이름을 쉼표로 추가 |
| `ENABLE_VISION_OCR` / `--enable-vision` | 텍스트로 곡목을 못 얻은 공연의 상세 이미지에서 곡목 추출 (기본 꺼짐) |
| `--vision-provider openai\|gemini`, `--vision-max-images`(≤3), `--vision-max-concerts`, `--vision-refresh`, `--vision-cache` | Vision 세부 옵션. 모델은 `OPENAI_VISION_MODEL`(기본 gpt-4o-mini) / `GEMINI_VISION_MODEL`(기본 gemini-3.1-flash-lite, 실제 모델명 확인 필요) |

Vision 결과도 규칙 매핑 → LLM 매핑 → `pending_works` 순서를 그대로 따르며, 성공한 공연만 캐시합니다. 테스트는 41개입니다.
