#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""영상이 비어 있는 마스터 곡에 yt-dlp 검색(API 쿼터 없음)으로 영상·30초 구간을 채운다. 영상 ID 는 검색 결과에서만 가져온다.
악장 하이라이트(highlight_label 의 'N악장')는 영상 챕터에서 그 악장 범위를 찾아 범위 안의 히트맵 봉우리를 쓰고,
챕터가 없으면 영상 전체의 히트맵 봉우리를 쓴다(구간 근거 source 로 구분). 사용: py scripts/fill_missing_master.py"""
import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from auto_highlights import clean_query, score, ytdlp_search  # noqa: E402
from find_highlights import label_movement, movement_regex  # noqa: E402

MASTER = ROOT / "data" / "master_works_150.json"


def meta(vid):
    r = subprocess.run([sys.executable, "-m", "yt_dlp", "--skip-download", "--dump-json", "--no-warnings", f"https://www.youtube.com/watch?v={vid}"],
                       capture_output=True, text=True, encoding="utf-8", timeout=120)
    return json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else {}


def peak(hm, lo, hi):
    """히트맵에서 [lo,hi) 안 가장 높은 지점의 시작 초 (영상 맨 앞 3% 제외)"""
    n = len(hm)
    if n < 10:
        return None
    best = max((h for i, h in enumerate(hm) if i >= max(2, int(n * 0.03)) and lo <= h["start_time"] < hi), key=lambda h: h["value"], default=None)
    return int(best["start_time"]) if best else None


def fill(w):
    q = clean_query(w["youtube_search_query"].replace("full performance", "").replace("official", ""))
    cands = ytdlp_search(q + " full", 8) or []
    cname = w["composer_en"].split()[-1]
    ranked = sorted(cands, key=lambda v: -score(v, q, cname))[:3]
    n = label_movement(w)
    for v in ranked:
        if score(v, q, cname) < 38:
            continue
        m = meta(v["id"])
        dur = m.get("duration") or v["dur"]
        hm = m.get("heatmap") or []
        rng, src = (0, dur), "whole"
        if n:
            rx = movement_regex(n)
            chs = m.get("chapters") or []
            hit = [c for c in chs if rx.search(c.get("title", ""))]
            if hit:
                nxt = next((c["start_time"] for c in chs if c["start_time"] > hit[0]["start_time"]), dur)
                rng, src = (hit[0]["start_time"], nxt), "chapter"
        p = peak(hm, rng[0], rng[1])
        st = p if p is not None else int(rng[0])
        st = int(max(rng[0], min(st, rng[1] - 30))) if rng[1] - rng[0] >= 30 else int(st)
        return w["slug"], {"video_id": v["id"], "start": st, "end": min(st + 30, int(dur)), "src": src, "heat": p is not None, "title": v["title"], "channel": v["channel"]}
    return w["slug"], None


def main():
    works = json.loads(MASTER.read_text(encoding="utf-8"))
    todo = [w for w in works if not w["youtube_video_id"]]
    print(f"대상 {len(todo)}곡", flush=True)
    res = {}
    with ThreadPoolExecutor(2) as ex:
        for slug, r in ex.map(fill, todo):
            res[slug] = r
            print(slug, "->", (r["title"][:50], r["src"], r["start"]) if r else "영상 없음", flush=True)
    for w in works:
        r = res.get(w["slug"])
        if r:
            w["youtube_video_id"], w["highlight_start_sec"], w["highlight_end_sec"] = r["video_id"], r["start"], r["end"]
    MASTER.write_text(json.dumps(works, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    json.dump(res, open(ROOT / "data" / "processed" / "fill_missing_report.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("완료", sum(1 for r in res.values() if r), "/", len(todo))


if __name__ == "__main__":
    main()
