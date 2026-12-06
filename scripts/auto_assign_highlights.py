#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""data/highlight_candidates.json 의 1순위 후보를 비어 있는 곡에 자동 지정한다 (tools/curator.html 의 자동 지정과 같은 순위 규칙).
영상 ID 는 YouTube API 결과에서만 가져오며, 이미 영상이 있는 곡은 건드리지 않는다.
사용: py scripts/auto_assign_highlights.py  →  py scripts/build_master_works.py --sync"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MASTER, CANDS = ROOT / "data" / "master_works_150.json", ROOT / "data" / "highlight_candidates.json"


def is_index(m):
    return len(re.findall(r"\d{1,2}:\d{2}", m["text"])) >= 3


def options(cands):
    opts = []
    for c in cands:
        rg = (c.get("movement") or {}).get("range")
        cms = [m for m in c.get("comment_highlights", []) if not is_index(m)]
        heats = c.get("heatmap_highlights", [])

        def push(k, strength, sec):
            out = bool(rg) and not (rg[0] - 2 <= sec < rg[1])
            if rg and sec < rg[1] and rg[1] - rg[0] >= 30:  # 악장 끝에 가까우면 시작을 앞으로 당겨 30초를 채운다
                sec = max(rg[0], min(sec, rg[1] - 30))
            end = min(sec + 30, rg[1]) if rg and sec < rg[1] else sec + 30
            opts.append(dict(c=c, k=k + (10 if out else 0), strength=strength, sec=sec, end=end))

        for h in heats + c.get("range_heatmap", []):
            near = any(h["start"] - 30 <= m["sec"] <= h["end"] + 30 for m in cms)
            push(0 if near else 1, h["value"], h["start"])
        for m in cms:
            if not any(h["start"] - 30 <= m["sec"] <= h["end"] + 30 for h in heats):
                push(2, m["likes"], m["sec"])
        if c.get("timing") in ("chapter", "movement_video") and c.get("start") is not None:
            push(3, 0, c["start"])
    opts.sort(key=lambda o: (o["k"], -o["strength"] if o["k"] % 10 <= 1 else 0, -o["c"]["score"], -o["strength"]))
    return opts


def main():
    works = json.loads(MASTER.read_text(encoding="utf-8"))
    cands = json.loads(CANDS.read_text(encoding="utf-8"))
    n = out = 0
    for w in works:
        if w.get("youtube_video_id") or not cands.get(w["slug"]):
            continue
        o = options(cands[w["slug"]])[0]
        w["youtube_video_id"], w["highlight_start_sec"], w["highlight_end_sec"] = o["c"]["video_id"], o["sec"], o["end"]
        n += 1
        out += o["k"] >= 10
    MASTER.write_text(json.dumps(works, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"자동 지정 {n}곡 (목표 악장 밖일 수 있음 {out}곡), 후보 없는 곡 {sum(1 for w in works if not w.get('youtube_video_id'))}곡")


if __name__ == "__main__":
    main()
