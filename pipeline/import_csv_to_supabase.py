#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""1단계 data/master_works_150.csv (유튜브 ID / 시작·종료 초를 채운 버전) -> Supabase master_works 일괄 Upsert.

검증 규칙 (하나라도 어기면 아무것도 업로드하지 않고 오류 목록을 출력)
  - youtube_video_id : 빈 칸이면 null. 값이 있으면 11자리 ID 또는 유튜브 URL(자동으로 ID 추출)
  - highlight_start_sec / highlight_end_sec : 빈 칸이면 null. 정수 초 또는 mm:ss, h:mm:ss
      * 둘 중 하나만 채우면 오류, 둘 다 채울 때는 시작 < 종료, 시작 >= 0
      * 시간 구간이 있으면 youtube_video_id 도 있어야 함
  - category / instrument 규칙(협주곡만 instrument), aliases 4개 이상, one_line_note 40자 이내, slug 형식/중복
  - mood_tags(' | ' 로 구분): 표준 분위기 태그 중 1~3개, 중복 불가.  CSV 에 mood_tags 컬럼 자체가 없으면(구버전 CSV) 검사하지 않고
    업로드에서도 제외해 DB 의 기존 태그를 건드리지 않는다.

사용 예)
  python pipeline/import_csv_to_supabase.py --dry-run     # 검증만 (네트워크 호출 없음)
  python pipeline/import_csv_to_supabase.py               # 검증 후 Upsert
  python pipeline/import_csv_to_supabase.py --skip-invalid  # 오류 행만 건너뛰고 나머지 업로드

주의: CSV 가 '기준 원본'입니다. 빈 칸으로 둔 유튜브 칸은 DB 에서도 null 로 덮어씁니다.
"""
import argparse
import csv
import re
import sys
from urllib.parse import parse_qs, urlparse

from common import (MASTER_CSV, MASTER_JSON, MOOD_TAGS, MOOD_TAGS_MAX, MOOD_TAGS_MIN, SupabaseREST, chunked,
                    load_env, read_json)

CATEGORIES = {"SYMPHONY", "CONCERTO", "ORCHESTRAL"}
INSTRUMENTS = {"PIANO", "VIOLIN", "CELLO", "VIOLIN_CELLO", "CLARINET", "GUITAR", "TRUMPET", "HORN",
               "FLUTE", "OBOE", "VIOLA", "HARP", "ORGAN", "OTHER"}
REQUIRED_TEXT = ["slug", "composer_ko", "composer_en", "title_ko", "title_en", "category",
                 "highlight_label", "highlight_cue_guide", "one_line_note", "youtube_search_query"]
SLUG_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
VIDEO_ID_RE = re.compile(r"^[A-Za-z0-9_-]{11}$")
DB_COLUMNS = ["slug", "composer_ko", "composer_en", "title_ko", "title_en", "aliases", "category",
              "instrument", "highlight_label", "highlight_cue_guide", "one_line_note", "mood_tags",
              "youtube_search_query", "youtube_video_id", "highlight_start_sec", "highlight_end_sec"]
OPTIONAL_COLUMNS = {"mood_tags"}     # CSV 에 없어도 되는 컬럼 (없으면 DB 값 유지)


class RowError(Exception):
    pass


def extract_video_id(raw):
    """빈 칸 -> None / 11자리 ID / 유튜브 URL -> ID. 해석 불가면 RowError."""
    v = (raw or "").strip()
    if not v:
        return None
    if VIDEO_ID_RE.match(v):
        return v
    try:
        u = urlparse(v if "://" in v else "https://" + v)
    except ValueError:
        raise RowError(f"youtube_video_id 형식 오류: {v!r}")
    host = (u.netloc or "").lower().removeprefix("www.").removeprefix("m.")
    cand = None
    if host == "youtu.be":
        cand = u.path.strip("/").split("/")[0]
    elif host in ("youtube.com", "music.youtube.com", "youtube-nocookie.com"):
        if u.path == "/watch":
            cand = (parse_qs(u.query).get("v") or [None])[0]
        else:
            m = re.match(r"^/(?:embed|shorts|live|v)/([^/?#]+)", u.path)
            cand = m.group(1) if m else None
    if cand and VIDEO_ID_RE.match(cand):
        return cand
    raise RowError(f"youtube_video_id 를 해석할 수 없음: {v!r} (11자리 ID 또는 유튜브 URL)")


def parse_seconds(raw, field):
    """빈 칸 -> None / '83', '83.0', '1:23', '0:01:23' -> 83"""
    v = (raw or "").strip()
    if not v:
        return None
    if re.fullmatch(r"\d+(\.0+)?", v):
        return int(float(v))
    m = re.fullmatch(r"(?:(\d+):)?(\d{1,2}):(\d{2})", v)
    if m:
        h, mi, se = int(m.group(1) or 0), int(m.group(2)), int(m.group(3))
        if se >= 60 or (m.group(1) and mi >= 60):
            raise RowError(f"{field} 시간 형식 오류: {v!r}")
        return h * 3600 + mi * 60 + se
    raise RowError(f"{field} 는 정수 초(예: 83) 또는 mm:ss 여야 함: {v!r}")


def build_record(row, has_mood=True):
    """CSV 한 행 -> DB 레코드. 오류는 RowError 목록으로 모아서 한 번에 던진다."""
    errs, warns = [], []
    rec = {k: (row.get(k) or "").strip() for k in REQUIRED_TEXT}
    for k in REQUIRED_TEXT:
        if not rec[k]:
            errs.append(f"{k} 가 비어 있음")
    if rec["slug"] and not SLUG_RE.match(rec["slug"]):
        errs.append(f"slug 형식 오류: {rec['slug']!r}")
    if rec["category"] and rec["category"] not in CATEGORIES:
        errs.append(f"category 는 {sorted(CATEGORIES)} 중 하나여야 함: {rec['category']!r}")
    if len(rec["one_line_note"]) > 40:
        errs.append(f"one_line_note {len(rec['one_line_note'])}자 (40자 이내)")

    instrument = (row.get("instrument") or "").strip() or None
    if rec["category"] == "CONCERTO" and not instrument:
        errs.append("협주곡(CONCERTO)인데 instrument 가 비어 있음")
    if rec["category"] in ("SYMPHONY", "ORCHESTRAL") and instrument:
        errs.append(f"{rec['category']} 는 instrument 가 비어 있어야 함: {instrument!r}")
    if instrument and instrument not in INSTRUMENTS:
        errs.append(f"알 수 없는 instrument: {instrument!r}")
    rec["instrument"] = instrument

    aliases = [a.strip() for a in re.split(r"\s*\|\s*", (row.get("aliases") or "").strip()) if a.strip()]
    if len(aliases) < 4:
        errs.append(f"aliases {len(aliases)}개 (최소 4개, 구분자 ' | ')")
    rec["aliases"] = aliases

    if has_mood:
        tags = [t.strip() for t in re.split(r"\s*\|\s*", (row.get("mood_tags") or "").strip()) if t.strip()]
        if not (MOOD_TAGS_MIN <= len(tags) <= MOOD_TAGS_MAX):
            errs.append(f"mood_tags {len(tags)}개 ({MOOD_TAGS_MIN}~{MOOD_TAGS_MAX}개, 구분자 ' | ')")
        if len(set(tags)) != len(tags):
            errs.append(f"mood_tags 중복: {tags}")
        unknown = [t for t in tags if t not in MOOD_TAGS]
        if unknown:
            errs.append(f"표준 분위기 태그가 아님: {unknown} (허용: {' / '.join(MOOD_TAGS)})")
        rec["mood_tags"] = tags

    vid = start = end = None
    for fn, name in ((lambda: extract_video_id(row.get("youtube_video_id")), "vid"),
                     (lambda: parse_seconds(row.get("highlight_start_sec"), "highlight_start_sec"), "start"),
                     (lambda: parse_seconds(row.get("highlight_end_sec"), "highlight_end_sec"), "end")):
        try:
            val = fn()
        except RowError as e:
            errs.append(str(e))
            val = None
        if name == "vid":
            vid = val
        elif name == "start":
            start = val
        else:
            end = val

    if (start is None) != (end is None):
        errs.append("highlight_start_sec 와 highlight_end_sec 는 둘 다 채우거나 둘 다 비워야 함")
    if start is not None and end is not None:
        if start < 0:
            errs.append("highlight_start_sec 는 0 이상이어야 함")
        if start >= end:
            errs.append(f"시작 초({start}) 는 종료 초({end}) 보다 작아야 함")
        elif end - start > 600:
            warns.append(f"하이라이트 길이가 {end - start}초로 10분을 넘음 (확인 필요)")
        elif end - start < 5:
            warns.append(f"하이라이트 길이가 {end - start}초로 매우 짧음 (확인 필요)")
        if vid is None:
            errs.append("시간 구간이 있는데 youtube_video_id 가 비어 있음")
    if vid is not None and start is None:
        warns.append("youtube_video_id 만 있고 시작/종료 초가 비어 있음 (구간 미지정)")

    rec["youtube_video_id"], rec["highlight_start_sec"], rec["highlight_end_sec"] = vid, start, end
    return rec, errs, warns


def load_and_validate(csv_path, master_json_path=None):
    with open(csv_path, "r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        missing_cols = [c for c in DB_COLUMNS if c not in (reader.fieldnames or []) and c not in OPTIONAL_COLUMNS]
        if missing_cols:
            raise SystemExit(f"[오류] CSV 에 필수 컬럼이 없습니다: {missing_cols}")
        has_mood = "mood_tags" in (reader.fieldnames or [])
        rows = list(reader)

    records, errors, warnings, seen = [], [], [], {}
    if not has_mood:
        warnings.append((0, "-", "CSV 에 mood_tags 컬럼이 없어 분위기 태그는 검사/업로드하지 않습니다 (scripts/build_master_works.py 로 추가)"))
    for i, row in enumerate(rows, start=2):                     # 헤더가 1행
        rec, errs, warns = build_record(row, has_mood)
        slug = rec.get("slug") or f"(행 {i})"
        if rec["slug"] in seen:
            errs.append(f"slug 중복 (이전 행 {seen[rec['slug']]})")
        elif rec["slug"]:
            seen[rec["slug"]] = i
        for e in errs:
            errors.append((i, slug, e))
        for w in warns:
            warnings.append((i, slug, w))
        if not errs:
            records.append(rec)

    # 1단계 JSON(기준 구조)과 비교: slug 집합 / 정적 필드가 달라졌다면 경고
    if master_json_path:
        try:
            master = {w["slug"]: w for w in read_json(master_json_path)}
        except FileNotFoundError:
            master = {}
        if master:
            csv_slugs = set(seen)
            for s in sorted(set(master) - csv_slugs):
                warnings.append((0, s, "master_works_150.json 에는 있으나 CSV 에 없는 곡"))
            for s in sorted(csv_slugs - set(master)):
                warnings.append((0, s, "CSV 에만 있고 master_works_150.json 에 없는 곡"))
            for rec in records:
                m = master.get(rec["slug"])
                if m:
                    for k in ("category", "instrument", "title_ko", "title_en"):
                        if m.get(k) != rec.get(k):
                            warnings.append((0, rec["slug"], f"{k} 가 1단계 JSON 과 다름: {m.get(k)!r} -> {rec.get(k)!r}"))
    return records, errors, warnings, len(rows)


def main(argv=None):
    load_env()
    ap = argparse.ArgumentParser(description="master_works_150.csv -> Supabase master_works Upsert")
    ap.add_argument("--csv", default=str(MASTER_CSV))
    ap.add_argument("--master-json", default=str(MASTER_JSON), help="비교 기준 1단계 JSON (없으면 비교 생략)")
    ap.add_argument("--dry-run", action="store_true", help="검증만 하고 Supabase 호출은 하지 않음")
    ap.add_argument("--skip-invalid", action="store_true", help="오류 행은 건너뛰고 나머지만 업로드")
    ap.add_argument("--batch-size", type=int, default=50)
    args = ap.parse_args(argv)

    records, errors, warnings, n_rows = load_and_validate(args.csv, args.master_json)
    print(f"[CSV] {n_rows}행 읽음 -> 유효 {len(records)}행 / 오류 {len({e[0] for e in errors})}행")

    for row_no, slug, msg in warnings:
        print(f"  경고 (행 {row_no or '-'}, {slug}): {msg}")
    if errors:
        print("\n[검증 오류]")
        for row_no, slug, msg in errors:
            print(f"  행 {row_no} ({slug}): {msg}")
        if not args.skip_invalid:
            print("\n오류를 수정한 뒤 다시 실행하세요. (오류 행만 건너뛰려면 --skip-invalid)")
            sys.exit(1)
        print(f"\n--skip-invalid: 오류 행 {len({e[0] for e in errors})}개를 제외하고 진행합니다.")

    ready = sum(1 for r in records if r["youtube_video_id"] and r["highlight_start_sec"] is not None)
    print(f"[요약] 업로드 대상 {len(records)}곡 (유튜브 구간 입력 완료 {ready}곡, 미입력 {len(records) - ready}곡)")
    if args.dry_run:
        print("[dry-run] Supabase 호출 없이 종료합니다.")
        return
    if not records:
        sys.exit("[오류] 업로드할 유효 행이 없습니다.")

    db = SupabaseREST()
    cols = [c for c in DB_COLUMNS if c in records[0]]               # mood_tags 컬럼이 없는 구버전 CSV 는 제외
    payload = [{k: r[k] for k in cols} for r in records]            # 모든 행이 같은 키 집합
    done = 0
    for batch in chunked(payload, args.batch_size):
        db.upsert("master_works", batch, on_conflict="slug")
        done += len(batch)
        print(f"  upsert {done}/{len(payload)}")
    print(f"[완료] master_works {done}곡 Upsert 완료")


if __name__ == "__main__":
    main()
