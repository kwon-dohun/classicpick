# 클픽 하이라이트 큐레이터 (`tools/curator.html`)

150곡의 `youtube_video_id`, `highlight_start_sec`, `highlight_end_sec`를 엑셀 없이 채우는 **로컬 전용** 도구입니다. 서버 설치 불필요, 데이터는 브라우저 밖으로 나가지 않습니다 (YouTube 플레이어 로드 제외).

## 실행

```bash
cd classicpick-mvp
python3 -m http.server 8000
# → http://localhost:8000/tools/curator.html
```

`curator.html`을 더블클릭(file://)으로도 열리지만, YouTube가 Referer 없는 임베드를 막을 수 있어(오류 153) **로컬 서버를 권장**합니다.

## 사용 순서

1. `data/master_works_150.json`을 창에 드래그하거나 [JSON 불러오기]. 이후엔 브라우저에 자동 저장되고, 다시 열면 복원됩니다.
2. 왼쪽 대시보드에서 `전체 / 완료 / 미완료`를 보고, `미완료만 보기`·카테고리·작곡가 검색으로 곡을 고릅니다.
3. **[유튜브에서 검색]** → 새 탭에서 원하는 영상을 찾고 URL(`watch?v=`, `youtu.be/`, 11자리 ID 모두 가능)을 붙여넣으면 오른쪽 플레이어에 바로 로드됩니다.
4. 하이라이트 지점에서 **S**(시작) / **E**(종료)를 누르면 정수 초가 채워집니다. ±1/±5 버튼과 `m:ss` 직접 입력도 가능합니다.
5. **L**(또는 구간 미리듣기)로 해당 구간만 반복 재생해 확인합니다. [끝 3초 확인]으로 종료 지점만 점검할 수 있습니다.
6. [JSON + CSV 내보내기] → `master_works_150.json` / `master_works_150.csv` 다운로드.

## 단축키

| 키 | 동작 | 키 | 동작 |
|---|---|---|---|
| S / E | 시작 / 종료 초 찍기 | ← → | ±5초 (Shift: ±1초) |
| Space | 재생 / 일시정지 | L | 구간 루프 |
| [ ] | 이전 / 다음 곡 | N | 다음 미완료 곡 |

입력창에 커서가 있으면 단축키가 꺼지고, Esc로 입력창을 빠져나옵니다. 플레이어(iframe)를 클릭해 포커스가 넘어가도 약 0.4초 뒤 자동으로 되돌립니다.

## 완료 / 경고 기준

- **완료**: 영상 ID + 시작 + 종료가 모두 있고 `시작 < 종료`.
- **임베드 불가(Error 101/150)**: 경고 배지가 뜨고 미완료로 집계됩니다. 다른 영상을 고르세요.
- 값 오류(ID 형식, 시작≥종료, 한쪽만 입력 등)가 있으면 내보내기 전에 목록으로 알려 줍니다.

## 내보내기 형식

1단계 파일과 동일합니다. 아무것도 수정하지 않고 내보내면 원본과 **바이트 단위로 같습니다**(JSON 들여쓰기 2칸, CSV는 UTF-8 BOM + CRLF, aliases는 ` | `로 연결).

## 내보낸 뒤

```bash
cp ~/Downloads/master_works_150.* data/
python3 scripts/build_mock_and_seed.py   # supabase/seed_master_works.sql 갱신
(cd web && npm run sync-data)            # web/data 복사본 갱신
bash scripts/verify_all.sh
```


## 분위기 태그(mood_tags)

큐레이터는 `mood_tags` 를 읽고 그대로 내보냅니다(작업창에서는 태그 뱃지로 표시). 태그가 비어 있는 예전 파일을 불러오면 내보낼 때 안내가 뜨며, 내보낸 파일을 `data/` 에 넣고 `python3 scripts/build_master_works.py` 를 실행하면 빈 태그만 채워집니다.
