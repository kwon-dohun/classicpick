#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""마스터 곡 파일(JSON/CSV) 정규화 도구 — 분위기 태그(mood_tags) 반영용.

하는 일
  1. data/master_works_150.json 을 읽어, mood_tags 가 비어 있거나 없는 곡에만 data/mood_tags.json 의 태그를 채운다.
     (이미 태그가 있는 곡, 유튜브 ID / 시작·종료 초 등 다른 값은 절대 바꾸지 않는다)
  2. 필드 순서를 표준(FIELDS)으로 맞춰 JSON 을 다시 쓴다  (indent=2, ensure_ascii=False, 끝에 개행)
  3. JSON 으로부터 CSV 를 만든다                           (UTF-8 BOM, CRLF, 최소 인용, aliases/mood_tags 는 ' | ' 로 연결)
  4. --sync 를 주면 supabase/seed_master_works.sql 과 web/data/ 도 함께 갱신한다.

이미 유튜브 정보를 입력해 둔 JSON/CSV 가 있다면(큐레이터로 만든 파일 등) 덮어쓰지 말고 이 스크립트로 태그만 합치세요:

    python3 scripts/build_master_works.py --sync
    python3 scripts/build_master_works.py --check      # 파일이 표준 형식과 같은지만 확인(쓰기 없음)

JSON 과 CSV 의 유튜브 값이 서로 다르면(한쪽만 수정한 경우) 어느 쪽이 최신인지 알 수 없으므로 아무것도 쓰지 않고 중단한다.
"""
import argparse
import csv
import io
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from common import MASTER_CSV, MASTER_JSON, MOOD_TAGS, MOOD_TAGS_JSON, MOOD_TAGS_MAX, MOOD_TAGS_MIN  # noqa: E402

FIELDS = ["slug", "composer_ko", "composer_en", "title_ko", "title_en", "aliases", "category", "instrument",
          "highlight_label", "highlight_cue_guide", "one_line_note", "mood_tags", "youtube_search_query",
          "youtube_video_id", "highlight_start_sec", "highlight_end_sec"]
CSV_COLUMNS = ["slug", "composer_ko", "title_ko", "highlight_label", "highlight_cue_guide", "youtube_search_query",
               "youtube_video_id", "highlight_start_sec", "highlight_end_sec", "composer_en", "title_en",
               "category", "instrument", "one_line_note", "mood_tags", "aliases"]
LIST_COLUMNS = ("aliases", "mood_tags")


def to_json_text(works):
    ordered = [{k: w.get(k) for k in FIELDS} for w in works]
    return json.dumps(ordered, indent=2, ensure_ascii=False) + "\n"


def to_csv_bytes(works):
    buf = io.StringIO(newline="")
    wr = csv.writer(buf, lineterminator="\r\n", quoting=csv.QUOTE_MINIMAL)
    wr.writerow(CSV_COLUMNS)
    for w in works:
        row = []
        for c in CSV_COLUMNS:
            v = w.get(c)
            row.append(" | ".join(v) if c in LIST_COLUMNS else ("" if v is None else str(v)))
        wr.writerow(row)
    return ("﻿" + buf.getvalue()).encode("utf-8")


def merge_mood_tags(works, assignment, force=False):
    """(채운 곡 수, 문제 목록)"""
    filled, problems = 0, []
    for w in works:
        cur = w.get("mood_tags") or []
        new = assignment.get(w["slug"])
        if force and new:
            w["mood_tags"], filled = list(new), filled + 1
        elif not cur:
            if not new:
                problems.append(f"{w['slug']}: data/mood_tags.json 에 태그가 없음")
                w["mood_tags"] = []
            else:
                w["mood_tags"], filled = list(new), filled + 1
        else:
            w["mood_tags"] = list(cur)
    for w in works:
        t = w["mood_tags"]
        if t and not (MOOD_TAGS_MIN <= len(t) <= MOOD_TAGS_MAX and len(set(t)) == len(t) and set(t) <= set(MOOD_TAGS)):
            problems.append(f"{w['slug']}: 허용되지 않는 mood_tags {t}")
    extra = sorted(set(assignment) - {w["slug"] for w in works})
    if extra:
        problems.append(f"data/mood_tags.json 에만 있는 slug: {extra[:5]}")
    return filled, problems


def youtube_mismatch(works, csv_path):
    """CSV 의 유튜브 값이 JSON 과 다른 곡 (없으면 [])"""
    if not csv_path.exists():
        return []
    rows = {r["slug"]: r for r in csv.DictReader(open(csv_path, encoding="utf-8-sig", newline=""))}
    bad = []
    for w in works:
        r = rows.get(w["slug"])
        if r is None:
            continue
        for k in ("youtube_video_id", "highlight_start_sec", "highlight_end_sec"):
            a = "" if w.get(k) is None else str(w[k])
            if (r.get(k) or "").strip() != a:
                bad.append(f"{w['slug']}.{k}: JSON={a!r} CSV={(r.get(k) or '').strip()!r}")
    return bad


def main(argv=None):
    ap = argparse.ArgumentParser(description="마스터 곡 JSON/CSV 정규화 + mood_tags 병합")
    ap.add_argument("--json", default=str(MASTER_JSON))
    ap.add_argument("--csv", default=str(MASTER_CSV))
    ap.add_argument("--moods", default=str(MOOD_TAGS_JSON))
    ap.add_argument("--force-mood", action="store_true", help="이미 있는 태그도 mood_tags.json 값으로 덮어쓴다")
    ap.add_argument("--check", action="store_true", help="쓰지 않고 표준 형식과 같은지만 확인")
    ap.add_argument("--sync", action="store_true", help="seed_master_works.sql 과 web/data 도 갱신")
    args = ap.parse_args(argv)
    jp, cp = Path(args.json), Path(args.csv)

    works = json.loads(jp.read_text(encoding="utf-8"))
    assignment = json.loads(Path(args.moods).read_text(encoding="utf-8")) if Path(args.moods).exists() else {}
    filled, problems = merge_mood_tags(works, assignment, args.force_mood)
    if problems:
        print("[오류]\n  " + "\n  ".join(problems))
        return 1
    mism = youtube_mismatch(works, cp)
    if mism:
        print("[중단] JSON 과 CSV 의 유튜브/구간 값이 다릅니다. 어느 쪽이 최신인지 확인한 뒤 맞춰 주세요 (아무것도 쓰지 않았습니다):")
        print("  " + "\n  ".join(mism[:10]) + (f"\n  … 외 {len(mism) - 10}건" if len(mism) > 10 else ""))
        return 1

    jtxt, cbytes = to_json_text(works), to_csv_bytes(works)
    same = jp.read_text(encoding="utf-8") == jtxt and cp.exists() and cp.read_bytes() == cbytes
    if args.check:
        print("[OK] 표준 형식과 동일" if same else "[차이] 표준 형식과 다릅니다 → python3 scripts/build_master_works.py")
        return 0 if same else 1

    jp.write_text(jtxt, encoding="utf-8")
    cp.write_bytes(cbytes)
    print(f"[완료] {len(works)}곡 · mood_tags 새로 채운 곡 {filled}곡\n  -> {jp}\n  -> {cp}")

    if args.sync:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "build_mock_and_seed.py")], check=True)
        dest = ROOT / "web" / "data"
        dest.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(jp, dest / "master_works_150.json")
        print(f"  -> {dest / 'master_works_150.json'}")
    else:
        print("다음: python3 scripts/build_mock_and_seed.py  &&  (cd web && npm run sync-data)   (또는 --sync)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
