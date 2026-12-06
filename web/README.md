# 클픽 (ClassicPick) — 3단계 Next.js 웹 MVP

예술의전당·롯데콘서트홀 클래식 공연 일정 + 곡별 하이라이트 구간 미리듣기. 모바일 퍼스트 PWA.
Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · lucide-react

## 실행

```bash
npm install
npm run dev        # http://localhost:3000
```
`.env.local` 이 없어도 `data/` 의 목업 JSON(마스터 150곡 + 공연 12건)으로 **모든 화면과 기능이 바로 동작**합니다.

## Supabase 연결 (선택)

`.env.local.example` 을 `.env.local` 로 복사해 두 값을 채우면 실시간 조회로 전환됩니다.

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...      # anon 키만! service_role 키 금지
```
- 2단계 `supabase/schema.sql` 의 RLS 덕분에 anon 키로 `master_works`, `concerts`, `concert_programs` 읽기만 가능합니다.
- 조회: `GET /rest/v1/concerts?select=*,concert_programs(...,master_works(*))&order=concert_date.asc` (supabase-js 없이 fetch 사용)
- 조회에 실패하면 화면이 비지 않도록 목업으로 자동 대체하고, 하단에 사유를 표시합니다.
- 환경변수는 빌드 시점에 치환되므로 값을 바꾼 뒤에는 dev 서버 재시작 / 재빌드가 필요합니다.

## 화면

| 경로 | 내용 |
|---|---|
| `/` | 월·공연장·장르(협주곡 선택 시 악기)·통합 검색 필터, 카드 안에서 프로그램 리스트 + `▶ 하이라이트` |
| `/concerts/[id]` | 공연 정보·출연진·가격·예매 CTA·찜하기, 곡별 label/note/cue guide, `하이라이트 이어 듣기` |
| `/my` | localStorage 기반 예습함, D-Day 순 정렬, 바로 이어 듣기 |

## 미니 플레이어 (`StickyPlayer`)

- 영상 등록 곡: YouTube IFrame Player API 로 `highlight_start_sec ~ highlight_end_sec` 구간만 재생. 구간 진행 바(탐색 가능)·재생/정지·이전/다음·구간 반복. 구간 끝에서 큐의 다음 곡으로 자동 이동.
- 영상 프레임은 `display:none` 으로 숨기지 않습니다. 접힘=썸네일 크기(128×72), 펼침=16:9 전체 폭.
  (YouTube 가이드는 임베드 뷰포트 200×200 이상을 권장하므로, 펼침 상태가 이를 충족합니다. 접힘 크기는 `StickyPlayer.tsx` 의 `compactFrame` 클래스에서 조정하세요.)
- `youtube_video_id === null` 곡: 에러 없이 `highlight_label`·`one_line_note`·`highlight_cue_guide` 와 **"유튜브에서 이 구간 찾기"**(`youtube_search_query` 검색 링크) 버튼을 보여줍니다.
- 임베드가 막힌 영상(오류 101/150 등)도 같은 방식으로 안내합니다.
- 영상 ID 와 구간은 Supabase `master_works` 에 채워 넣거나(2단계 `import_csv_to_supabase.py`), 목업 모드에서는 `data/master_works_150.json` 의 `youtube_video_id / highlight_start_sec / highlight_end_sec` 를 직접 채우면 즉시 임베드 재생됩니다. (값이 없으면 null 로 두세요.)

## 데이터 동기화

`data/` 는 1~2단계 산출물의 사본입니다. 원본이 바뀌면 `npm run sync-data` (같은 저장소의 `../data` 를 복사).

## PWA

`public/manifest.json`, SVG/PNG 아이콘(`public/icons`), 앱 셸 오프라인 캐시 서비스 워커(`public/sw.js`, 프로덕션에서만 등록).
외부 도메인(YouTube·Supabase)은 서비스 워커가 건드리지 않습니다.

## 폰트

Pretendard(본문)·Noto Serif KR(제목)을 CDN 에서 불러오며, 실패해도 시스템 한글 폰트로 대체됩니다.

## 구조

```
src/app            layout, 페이지 3종(/ , /concerts/[id], /my), globals.css(디자인 토큰·애니메이션)
src/components     ConcertCard, ProgramRow, PlayButton, StickyPlayer, PlayerProvider, FilterBar, ...
src/lib            data(하이브리드 로더) · filter(검색/필터/큐) · format(KST 날짜·D-Day) · favorites · youtube
src/types          domain.ts (master_works / concerts / concert_programs 와 1:1), youtube.d.ts
```
