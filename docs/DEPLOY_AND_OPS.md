# 클픽 배포 · 운영 가이드

배포(Vercel) → 자동 수집(GitHub Actions) → 공유 썸네일/SEO 확인까지의 설정 순서입니다.

## 1. GitHub Secrets (자동 수집용)

`Settings → Secrets and variables → Actions → New repository secret`

| 이름 | 필수 | 값 |
|---|---|---|
| `KOPIS_API_KEY` | 필수 | KOPIS 오픈API 서비스 인증키 |
| (Variables) `KOPIS_SCOPE` | 선택 | `major`/`metro`(기본)/`all` 수집 범위 |
| (Variables) `ENABLE_VISION_OCR` | 선택 | `true` 면 이미지 곡목 추출(OpenAI/Gemini 키 필요, 비용 발생) |
| `SUPABASE_URL` | 필수 | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | 필수 | Supabase → Project Settings → API 의 **service_role** 키 |
| `LLM_PROVIDER` | 선택 | `openai` / `gemini` / `none` (비우면 `none`) |
| `OPENAI_API_KEY` | 선택 | `LLM_PROVIDER=openai` 일 때만 |
| `GEMINI_API_KEY` | 선택 | `LLM_PROVIDER=gemini` 일 때만 |

- 필수 3개가 비어 있으면 워크플로우가 첫 단계에서 어떤 값이 빠졌는지 알려 주며 실패합니다.
- LLM 키가 없으면 실패하지 않고 규칙 매핑(`--no-llm`)만 수행하고 경고를 남깁니다. 이 경우 미매핑 곡이 더 많이 나옵니다.
- `service_role` 키는 GitHub Secrets 에만 두세요. Vercel 이나 프론트 코드에는 넣지 않습니다.

## 2. Vercel 환경변수 (웹 배포용)

프로젝트 설정에서 **Root Directory = `web`**, Framework = Next.js 로 두고 `Settings → Environment Variables` 에 등록합니다.

| 이름 | 값 | 비고 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트 URL | 비우면 목업 데이터로 동작 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **anon** 키 | service_role 키 금지 |
| `NEXT_PUBLIC_SITE_URL` | 배포 주소. 예: `https://classicpick.vercel.app` | 비우면 위 예시 주소를 사용. 커스텀 도메인을 쓰면 반드시 변경 |

- `NEXT_PUBLIC_*` 값은 빌드 때 코드에 박히므로, 값을 바꾸면 **Redeploy** 해야 반영됩니다.
- 공연 상세의 메타태그 · OG 이미지 · sitemap 은 서버에서 Supabase 를 읽고, 1시간 단위로 갱신됩니다. 수집 직후 최대 1시간 뒤에 반영됩니다.
- 목업 공연(`MOCK-*`)은 가상 데이터라 sitemap 과 JSON-LD 에서 빠지고 `noindex` 가 붙습니다. 운영 전에 `delete from concerts where kopis_id like 'MOCK-%';` 로 지워도 됩니다.

## 3. KOPIS 키 발급 → 첫 자동 수집 체크리스트

1. [ ] KOPIS 오픈API(kopis.or.kr) 에서 서비스 인증키를 신청해 발급받는다.
2. [ ] Supabase SQL Editor 에서 `schema.sql` → `seed_master_works.sql` 순서로 실행한다. (150곡 `youtube_video_id`/구간을 채웠다면 `import_csv_to_supabase.py` 로 반영)
3. [ ] 위 1번 표대로 GitHub Secrets 를 등록한다.
4. [ ] `Actions → Sync concerts (KOPIS → Supabase) → Run workflow` 에서 **dry_run 체크** 후 실행한다. 로그에서 수집 건수와 `검수 대기` 건수를 확인한다.
5. [ ] 문제없으면 dry_run 을 끄고 다시 실행한다. Supabase `concerts` / `concert_programs` 테이블에 행이 들어왔는지 본다.
6. [ ] 실행 요약(Summary)의 미매핑 곡 표를 확인한다. 1건 이상이면 `pending-works-<run id>` Artifact(30일 보관)로 `pending_works.json` 을 내려받아 마스터 곡에 반영한다. 같은 항목은 Supabase `pending_works` 에도 쌓입니다.
7. [ ] 사이트에서 새 공연이 보이는지 확인한다. (Supabase 연결 후 최대 1시간)
8. [ ] 이후엔 매주 월·목 05:00(KST) 자동 실행된다. 실패하면 GitHub 가 저장소 관리자에게 이메일을 보낸다.

> 예약 실행은 GitHub 부하에 따라 몇 분~수십 분 늦게 시작될 수 있습니다. 공개 저장소는 60일간 활동이 없으면 예약 실행이 자동 중지되니, 가끔 커밋하거나 Actions 탭에서 다시 켜 주세요.

## 4. 공유 썸네일 · SEO 확인 체크리스트

배포 주소를 `https://example.com` 으로 가정합니다.

1. [ ] `https://example.com/sitemap.xml` 에 메인, `/my`, `/concerts/...` 가 나온다.
2. [ ] `https://example.com/robots.txt` 에 `Sitemap:` 줄이 있다.
3. [ ] `https://example.com/opengraph-image` 가 1200×630 카드로 열린다.
4. [ ] `https://example.com/concerts/<공연 id>/opengraph-image` 에 공연명 · 일시 · 공연장 · 대표 곡이 한글로 정상 표시된다.
5. [ ] 공연 상세 페이지 소스에 `og:title`, `og:image`, `<script type="application/ld+json">` 이 있다.
6. [ ] [Google 리치 결과 테스트](https://search.google.com/test/rich-results) 에 공연 상세 URL 을 넣어 `Event`(MusicEvent) 가 인식되는지 본다.
7. [ ] 카카오톡에 공연 링크를 붙여 넣어 썸네일이 뜨는지 본다. 예전 이미지가 계속 보이면 카카오 [공유 디버거](https://developers.kakao.com/tool/debugger/sharing) 에서 해당 URL 의 캐시를 초기화한다.
8. [ ] [Google Search Console](https://search.google.com/search-console) 에 사이트를 등록하고 `sitemap.xml` 을 제출한다.

문제가 생기면:

- **썸네일이 영문 폴백 카드로 나옴**: 서버에서 구글 폰트를 받지 못한 경우입니다. 폴백 카드는 60초만 캐시되므로 잠시 뒤 다시 시도하세요. 계속되면 Vercel 함수 로그에서 외부 네트워크 오류를 확인하세요.
- **링크 미리보기 도메인이 다름**: `NEXT_PUBLIC_SITE_URL` 을 확인하고 Redeploy 하세요.
- **CI 의 `npm ci` 가 실패**: `web/package-lock.json` 이 저장소에 없는 경우입니다. `cd web && npm install` 후 lock 파일을 커밋하세요. (없어도 CI 는 `npm install` 로 대체해 통과합니다.)
