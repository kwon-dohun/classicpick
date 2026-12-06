#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""수집/매핑 결과를 Supabase 에 적재한다. (fetch_kopis -> normalize_programs -> 이 스크립트)

  concerts          : kopis_id 기준 upsert
  concert_programs  : (concert_id, order_index) 기준 upsert, 줄어든 뒤쪽 순번은 삭제
                      * DB 에서 직접 고친 행(match_method='manual')은 덮어쓰지 않음
  pending_works     : (concert_id, raw_title) 기준 insert, 이미 있으면 건드리지 않음(검수 상태 보존)

선행 조건: schema.sql 실행 + import_csv_to_supabase.py(또는 seed_master_works.sql)로 master_works 적재

사용 예)
  python pipeline/upload_to_supabase.py --dry-run
  python pipeline/upload_to_supabase.py
  python pipeline/upload_to_supabase.py --concerts data/mock_concerts.json     # 목업을 DB 로 올려 볼 때
"""
import argparse
import sys

from common import (PROCESSED_DIR, RAW_DIR, SupabaseREST, chunked, load_concerts, load_env, read_json)

CONCERT_COLUMNS = ["kopis_id", "title", "venue", "region", "is_major_hall", "concert_date", "run_end_date",
                   "performers", "poster_url", "price_info", "booking_links", "raw_program_text"]


def concert_row(c):
    row = {k: c.get(k) for k in CONCERT_COLUMNS}
    row["performers"] = row["performers"] or []
    row["booking_links"] = row["booking_links"] or []
    row["is_major_hall"] = bool(row["is_major_hall"])      # 구버전 수집 결과(필드 없음) -> false
    return row


def main(argv=None):
    load_env()
    ap = argparse.ArgumentParser(description="concerts / concert_programs / pending_works 적재")
    ap.add_argument("--concerts", default=str(RAW_DIR / "kopis_concerts.json"))
    ap.add_argument("--programs", default=str(PROCESSED_DIR / "concert_programs.json"))
    ap.add_argument("--pending", default=str(PROCESSED_DIR / "pending_works.json"))
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args(argv)

    concerts = load_concerts(args.concerts)
    programs = read_json(args.programs)
    pending = read_json(args.pending)
    rows = [concert_row(c) for c in concerts]
    n_prog = sum(len(r["programs"]) for r in programs)
    print(f"[입력] 공연 {len(rows)}건 / 프로그램 {n_prog}곡 / 검수 대기 {len(pending)}건")
    if args.dry_run:
        print("[dry-run] Supabase 호출 없이 종료합니다.")
        return

    db = SupabaseREST()

    # 0) slug -> master_works.id
    slug_to_id = {r["slug"]: r["id"] for r in db.select("master_works", "id,slug")}
    if not slug_to_id:
        sys.exit("[오류] master_works 가 비어 있습니다. 먼저 import_csv_to_supabase.py 를 실행하세요.")

    # 1) concerts upsert -> kopis_id -> id
    kopis_to_id = {}
    for batch in chunked(rows, 100):
        for r in db.upsert("concerts", batch, on_conflict="kopis_id", returning=True):
            kopis_to_id[r["kopis_id"]] = r["id"]
    print(f"[concerts] {len(kopis_to_id)}건 upsert")

    # 2) concert_programs
    ids = list(kopis_to_id.values())
    manual_keys = set()
    for chunk in chunked(ids, 50):
        for r in db.select("concert_programs", "concert_id,order_index",
                           concert_id=f"in.({','.join(chunk)})", match_method="eq.manual"):
            manual_keys.add((r["concert_id"], r["order_index"]))

    prog_rows, unknown_slugs, skipped_manual = [], set(), 0
    last_order = {}
    for rec in programs:
        cid = kopis_to_id.get(rec["kopis_id"])
        if not cid:
            print(f"  ! 공연을 찾을 수 없어 건너뜀: {rec['kopis_id']}")
            continue
        last_order[cid] = len(rec["programs"])
        for p in rec["programs"]:
            if (cid, p["order_index"]) in manual_keys:
                skipped_manual += 1
                continue
            slug = p.get("work_slug")
            work_id = slug_to_id.get(slug) if slug else None
            if slug and work_id is None:
                unknown_slugs.add(slug)
            prog_rows.append({
                "concert_id": cid, "work_id": work_id, "raw_title": p["raw_title"],
                "order_index": p["order_index"],
                "match_confidence": p.get("match_confidence") if work_id else None,
                "match_method": p.get("match_method") if work_id else None,
            })
    for batch in chunked(prog_rows, 200):
        db.upsert("concert_programs", batch, on_conflict="concert_id,order_index")
    for cid, n in last_order.items():     # 이전 실행에서 더 많았던 순번 정리
        if n == 0:                        # 이번 실행에서 곡목을 못 얻은 공연(이미지만 있는 공연 등)은 기존 곡목을 지우지 않음
            continue
        db.delete("concert_programs", concert_id=f"eq.{cid}", order_index=f"gt.{n}")
    print(f"[concert_programs] {len(prog_rows)}곡 upsert (수동 보정 {skipped_manual}곡은 유지)")
    if unknown_slugs:
        print(f"  ! master_works 에 없는 slug (work_id=null 로 저장): {sorted(unknown_slugs)}")

    # 3) pending_works
    pend_rows = []
    for p in pending:
        cid = kopis_to_id.get(p["kopis_id"])
        if not cid:
            continue
        pend_rows.append({"raw_title": p["raw_title"], "concert_id": cid, "order_index": p.get("order_index"),
                          "suggested_composer": p.get("suggested_composer"), "status": "PENDING"})
    for batch in chunked(pend_rows, 200):
        db.upsert("pending_works", batch, on_conflict="concert_id,raw_title", ignore_duplicates=True)
    print(f"[pending_works] {len(pend_rows)}건 전송 (이미 있는 항목은 유지)")
    print("[완료]")


if __name__ == "__main__":
    main()
