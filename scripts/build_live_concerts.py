#!/usr/bin/env python3
"""수집한 실제 공연(data/raw + data/processed) -> web/data/live_concerts.json.
Supabase 없이도 웹이 실제 일정·예매 링크를 보여주게 하는 정적 스냅샷. 목업과 같은 형식이라 웹 로더가 그대로 읽는다.
  python3 pipeline/fetch_kopis.py && python3 pipeline/normalize_programs.py && python3 scripts/build_live_concerts.py
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "pipeline"))
from composers import detect_composers, load_composers  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.loads((ROOT / p).read_text(encoding="utf-8"))

raw = load("data/raw/kopis_concerts.json")
raw = raw if isinstance(raw, list) else raw["concerts"]
programs = {c["kopis_id"]: c["programs"] for c in load("data/processed/concert_programs.json")}
full_en = {c["name_full_en"]: c["slug"] for c in load_composers()}
work_composer = {w["slug"]: full_en.get(w["composer_en"]) for w in load("data/master_works_150.json")}

out = []
for c in raw:
    if not c.get("booking_links"):  # 예매할 수 없는 공연은 서비스 목적과 맞지 않아 제외
        continue
    progs = programs.get(c["kopis_id"], [])
    found = set(detect_composers(c.get("title"), c.get("raw_program_text"), *[p["raw_title"] for p in progs]))
    found |= {work_composer.get(p.get("work_slug")) for p in progs} - {None}
    c = {k: v for k, v in c.items() if k not in ("styurls", "raw_program_text", "source")}
    c["composers"] = [s for s in (x["slug"] for x in load_composers()) if s in found]  # 사전 순서로 고정
    c["programs"] = [
        {k: p.get(k) for k in ("order_index", "raw_title", "work_slug", "match_confidence", "match_method")}
        for p in progs
    ]
    out.append(c)

if len(out) < 50:  # 수집 장애로 빈 스냅샷이 배포되는 것 방지
    sys.exit(f"[중단] 공연이 {len(out)}건뿐입니다. 기존 스냅샷을 유지합니다.")

dest = ROOT / "web" / "data" / "live_concerts.json"
dest.write_text(json.dumps({"concerts": out}, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"OK: 공연 {len(out)}건 (예매 링크 있음, 주요 홀 {sum(c['is_major_hall'] for c in out)}) -> {dest}")
