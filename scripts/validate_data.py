#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""데이터 정합성 검증 (네트워크/DB 불필요).

  python3 scripts/validate_data.py

검사 항목
  1. master_works_150.json : 150곡, 필드/규칙(카테고리·악기·별칭≥4·한줄평≤40자·유튜브 null 규칙)
  2. master_works_150.csv  : JSON 과 필드별 동일 (pipeline/import_csv_to_supabase.py 와 같은 검증기 사용)
  3. mock_concerts.json    : 12건, 공연장 2곳, 곡마다 마스터 slug 존재, 공연당 매핑 곡 2~3개,
                             region / is_major_hall / booking_links 형식
  3b. supabase/schema.sql  : concerts 테이블에 수집 스크립트가 쓰는 컬럼(region, is_major_hall 포함)과 업그레이드 블록이 있음
  4. supabase/seed_*.sql   : 현재 JSON 에서 재생성한 결과와 동일 (오래된 시드 방지)
  5. web/data/*.json       : data/ 와 동일 (프론트 사본이 최신인지)
"""
import filecmp
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))

CATEGORIES = {"SYMPHONY", "CONCERTO", "ORCHESTRAL"}
INSTRUMENTS = {"PIANO", "VIOLIN", "CELLO", "VIOLIN_CELLO", "CLARINET", "GUITAR", "TRUMPET", "HORN", "FLUTE", "OBOE", "VIOLA", "HARP", "ORGAN", "OTHER"}  # supabase/schema.sql 과 동일
FIELDS = ["slug", "composer_ko", "composer_en", "title_ko", "title_en", "aliases", "category", "instrument",
          "highlight_label", "highlight_cue_guide", "one_line_note", "mood_tags", "youtube_search_query",
          "youtube_video_id", "highlight_start_sec", "highlight_end_sec"]
VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
from common import MOOD_TAGS, MOOD_TAGS_MAX, MOOD_TAGS_MIN  # noqa: E402  (표준 분위기 태그: 단일 기준)
import fetch_kopis  # noqa: E402  (지역 정규화·주요 콘서트홀 판별 규칙을 목업 검증에도 사용)
import upload_to_supabase as upl  # noqa: E402

errors: list[str] = []
checks = 0


def check(cond: bool, msg: str) -> None:
    global checks
    checks += 1
    if not cond:
        errors.append(msg)


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def validate_master(master: list) -> None:
    check(len(master) == 150, f"마스터 곡 수 {len(master)} != 150")
    slugs = [w.get("slug") for w in master]
    check(len(set(slugs)) == len(slugs), "slug 중복")
    for w in master:
        s = w.get("slug", "?")
        check(list(w.keys()) == FIELDS, f"{s}: 필드 구성/순서 불일치")
        check(bool(SLUG.match(s)), f"{s}: slug 형식")
        check(w["category"] in CATEGORIES, f"{s}: category")
        if w["category"] == "CONCERTO":
            check(w["instrument"] in INSTRUMENTS, f"{s}: 협주곡은 instrument 필수/허용값")
        else:
            check(w["instrument"] is None, f"{s}: 협주곡이 아니면 instrument 는 null")
        check(isinstance(w["aliases"], list) and len(w["aliases"]) >= 4, f"{s}: aliases 4개 이상")
        check(len(w["one_line_note"]) <= 40, f"{s}: one_line_note 40자 초과")
        tags = w["mood_tags"]
        check(isinstance(tags, list) and MOOD_TAGS_MIN <= len(tags) <= MOOD_TAGS_MAX, f"{s}: mood_tags 는 {MOOD_TAGS_MIN}~{MOOD_TAGS_MAX}개")
        check(isinstance(tags, list) and len(set(tags)) == len(tags) and set(tags) <= set(MOOD_TAGS), f"{s}: mood_tags 가 표준 태그가 아니거나 중복: {tags}")
        for k in ("composer_ko", "composer_en", "title_ko", "title_en", "highlight_label", "highlight_cue_guide", "youtube_search_query"):
            check(isinstance(w[k], str) and w[k].strip() != "", f"{s}: {k} 비어 있음")
        vid, st, en = w["youtube_video_id"], w["highlight_start_sec"], w["highlight_end_sec"]
        if vid is None:
            check(st is None and en is None, f"{s}: 영상 ID 없이 구간 값이 있음")
        else:
            check(bool(VIDEO_ID.match(vid)), f"{s}: youtube_video_id 형식")
            check((st is None) == (en is None), f"{s}: 시작/종료는 함께 있거나 함께 없어야 함")
            if st is not None and en is not None:
                check(0 <= st < en, f"{s}: start < end 이어야 함")


def validate_mood_sources(master: list) -> None:
    """표준 태그 목록이 Python · SQL · 웹(TS) 에서 모두 같은지, 150곡이 모든 태그를 한 번 이상 쓰는지"""
    check(len(set(MOOD_TAGS)) == len(MOOD_TAGS) and 6 <= len(MOOD_TAGS) <= 7, f"표준 태그는 6~7개, 중복 없음: {MOOD_TAGS}")
    sql = (ROOT / "supabase" / "schema.sql").read_text(encoding="utf-8")
    m = re.search(r"mood_tags <@ array\[(.*?)\]::text\[\]", sql, re.S)
    sql_tags = re.findall(r"'([^']+)'", m.group(1)) if m else None
    check(sql_tags == MOOD_TAGS, f"supabase/schema.sql 의 mood_tags 허용 목록이 pipeline/common.py 와 다름: {sql_tags}")
    ts = (ROOT / "web" / "src" / "lib" / "mood.ts").read_text(encoding="utf-8")
    m = re.search(r"MOOD_TAGS\s*=\s*\[(.*?)\]\s*as const", ts, re.S)
    ts_tags = re.findall(r'"([^"]+)"', m.group(1)) if m else None
    check(ts_tags == MOOD_TAGS, f"web/src/lib/mood.ts 의 MOOD_TAGS 가 pipeline/common.py 와 다름: {ts_tags}")
    used = {t for w in master for t in w["mood_tags"]}
    check(used == set(MOOD_TAGS), f"한 곡도 쓰지 않는 표준 태그: {sorted(set(MOOD_TAGS) - used)}")


def validate_csv(master: list) -> None:
    import import_csv_to_supabase as imp  # pipeline/ 의 검증기를 그대로 재사용

    records, errs, warns, n = imp.load_and_validate(ROOT / "data" / "master_works_150.csv", ROOT / "data" / "master_works_150.json")
    check(not errs, f"CSV 검증 오류 {len(errs)}건: {errs[:2]}")
    check(n == len(master) == len(records), f"CSV 행 수 {n}/{len(records)} != JSON {len(master)}")
    by = {r["slug"]: r for r in records}
    for w in master:
        r = by.get(w["slug"])
        check(r is not None, f"{w['slug']}: CSV 에 없음")
        if r:
            for k in imp.DB_COLUMNS:
                check(r[k] == w[k], f"{w['slug']}: CSV/JSON 불일치 ({k})")


def validate_mock(master: list) -> None:
    mock = load(ROOT / "data" / "mock_concerts.json")["concerts"]
    slugs = {w["slug"] for w in master}
    check(len(mock) == 12, f"목업 공연 수 {len(mock)} != 12")
    check({c["venue"] for c in mock} == {"예술의전당 콘서트홀", "롯데콘서트홀"}, "목업 공연장 구성")
    check(len({c["kopis_id"] for c in mock}) == len(mock), "kopis_id 중복")
    unmapped = 0
    for c in mock:
        mapped = [p for p in c["programs"] if p["work_slug"]]
        check(2 <= len(mapped) <= 3, f"{c['kopis_id']}: 매핑 곡 2~3개")
        check([p["order_index"] for p in c["programs"]] == list(range(1, len(c["programs"]) + 1)), f"{c['kopis_id']}: order_index 연속")
        check(re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$", c["concert_date"]) is not None, f"{c['kopis_id']}: concert_date 형식")
        check(isinstance(c.get("region"), str) and c["region"] == fetch_kopis.normalize_region(c["region"]),
              f"{c['kopis_id']}: region 은 정규화된 지역명(예: 서울)")
        check(c.get("is_major_hall") is True, f"{c['kopis_id']}: 목업 공연장은 모두 주요 콘서트홀")
        check(c["is_major_hall"] == fetch_kopis.is_major_hall(c["venue"]), f"{c['kopis_id']}: is_major_hall 이 공연장 판별 규칙과 다름")
        check(isinstance(c["booking_links"], list) and c["booking_links"]
              and all(isinstance(b, dict) and b.get("provider") and re.match(r"^https?://", b.get("url", "")) for b in c["booking_links"]),
              f"{c['kopis_id']}: booking_links 는 [{{provider, url(http/https)}}]")
        for p in c["programs"]:
            if p["work_slug"]:
                check(p["work_slug"] in slugs, f"{c['kopis_id']}: 없는 slug {p['work_slug']}")
            else:
                unmapped += 1
                check(p["work_id"] is None, f"{c['kopis_id']}: 미매핑 곡의 work_id 는 null")
    check(unmapped >= 1, "미매핑(폴백 UI 테스트) 곡이 1개 이상 필요")


def validate_concert_schema() -> None:
    sql = (ROOT / "supabase" / "schema.sql").read_text(encoding="utf-8")
    m = re.search(r"create table if not exists public\.concerts \((.*?)\n\);", sql, re.S)
    check(m is not None, "schema.sql 에서 concerts 테이블 정의를 찾지 못함")
    cols = set(re.findall(r"^  ([a-z_]+)\s+[a-z]", m.group(1), re.M)) if m else set()
    need = set(upl.CONCERT_COLUMNS)
    check(need <= cols, f"upload_to_supabase.CONCERT_COLUMNS 중 schema.sql 에 없는 컬럼: {sorted(need - cols)}")
    for col in ("region", "is_major_hall"):
        check(re.search(rf"alter table public\.concerts add column if not exists {col}\b", sql) is not None,
              f"schema.sql 에 {col} 업그레이드(ALTER TABLE ... ADD COLUMN IF NOT EXISTS) 가 없음")
    check("is_major_hall boolean not null default false" in re.sub(r"\s+", " ", sql), "is_major_hall 은 NOT NULL DEFAULT false")
    check("concerts_region_concert_date_idx" in sql, "region 인덱스 없음")


def validate_seed_fresh() -> None:
    """build_mock_and_seed.py 를 임시 사본에서 돌려 현재 산출물과 비교"""
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        (t / "data").mkdir()
        (t / "supabase").mkdir()
        (t / "scripts").mkdir()
        (t / "data" / "master_works_150.json").write_bytes((ROOT / "data" / "master_works_150.json").read_bytes())
        (t / "scripts" / "build_mock_and_seed.py").write_bytes((ROOT / "scripts" / "build_mock_and_seed.py").read_bytes())
        r = subprocess.run([sys.executable, str(t / "scripts" / "build_mock_and_seed.py")], capture_output=True, text=True)
        check(r.returncode == 0, f"build_mock_and_seed.py 실행 실패: {r.stderr[-200:]}")
        for rel in ("data/mock_concerts.json", "supabase/seed_master_works.sql", "supabase/seed_mock_concerts.sql"):
            check((t / rel).exists() and filecmp.cmp(t / rel, ROOT / rel, shallow=False), f"{rel} 이 오래됨 → python3 scripts/build_mock_and_seed.py 재실행")


def validate_web_copy() -> None:
    for f in ("master_works_150.json", "mock_concerts.json", "composers.json"):
        a, b = ROOT / "data" / f, ROOT / "web" / "data" / f
        check(b.exists() and filecmp.cmp(a, b, shallow=False), f"web/data/{f} 가 data/{f} 와 다름 → (cd web && npm run sync-data)")


def main() -> int:
    master = load(ROOT / "data" / "master_works_150.json")
    validate_master(master)
    validate_mood_sources(master)
    validate_csv(master)
    validate_mock(master)
    validate_concert_schema()
    validate_seed_fresh()
    validate_web_copy()
    if errors:
        print(f"[FAIL] {len(errors)}건 / 검사 {checks}개")
        for e in errors[:40]:
            print("  -", e)
        return 1
    print(f"[OK] 데이터 정합성 검사 {checks}개 통과 (마스터 {len(master)}곡, 목업 공연 12건)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
