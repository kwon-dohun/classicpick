#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""마스터에 없는 클래식 곡목(미매칭 raw_title)에 자동으로 하이라이트 영상·구간을 붙인다 (2단계 자동 등재).

흐름: 미매칭 곡목 → 클래식 후보만 거름(작곡가 사전/‘작곡가: 곡’ 형식, OST·가곡·행사 문구 제외)
      → yt-dlp ytsearch 로 영상 검색(YouTube API 쿼터 안 씀) → 제목·채널·길이로 점수 → 최고 후보
      → yt-dlp 히트맵의 가장 많이 다시 본 구간(없으면 영상 앞부분)을 30초로.
영상 ID 는 YouTube 검색 결과에서만 가져온다(생성·추측 없음). 결과는 사람이 검수하지 않은 '자동 선정'이다.
출력: data/auto_highlights.json  {정규화된 raw_title: {...}}   캐시: data/processed/auto_search_cache.json
사용: py pipeline/auto_highlights.py [--limit N] [--workers 3]"""
import argparse
import json
import math
import re
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "pipeline"))
from composers import detect_composers, load_composers  # noqa: E402
from find_highlights import heatmap_highlights  # noqa: E402

LIVE = ROOT / "web" / "data" / "live_concerts.json"
OUT = ROOT / "data" / "auto_highlights.json"
CACHE = ROOT / "data" / "processed" / "auto_search_cache.json"

NON = re.compile(r"지브리|디즈니|OST|드라마|영화|뮤지컬|애니|캐롤|캐럴|Christmas|크리스마스|가요|트로트|동요|Disney|Ghibli|Pixar|겨울왕국|토토로|해리|Harry|Polar|주제\s*:|게스트|^\d{4}[.\-]|Arr\.|편곡|Medley|메들리", re.I)
PAT = re.compile(r"^(?:[A-ZÀ-Ž][\w\.\-]*\.?\s+){0,3}[A-ZÀ-Ž][\w'’\-]+\s*:\s*\S")
BAD_V = re.compile(r"piano roll|synthesia|midi|tutorial|karaoke|cover\b|8d|slowed|reverb|reaction|sheet music|score video|lesson|how to|ringtone|nightcore|lofi|remix|guitar pro|animated score", re.I)
GOOD_CH = re.compile(r"orchestra|philharmon|symphon|quartet|opera|classic|official|records|deutsche grammophon|decca|naxos|medici|sony|warner|hänssler|harmonia|bbc|nhk|proms|festival|concert|trio|ensemble", re.I)


def norm(t):
    return re.sub(r"\s+", " ", t).strip()


def classical_candidate(t):
    if len(t) < 8 or NON.search(t):
        return False
    if re.match(r"^[가-힣]{2,4}\s*:", t) and not detect_composers(t):
        return False
    return bool(detect_composers(t)) or bool(PAT.match(t))


def clean_query(t):
    q = re.sub(r"\([^)]*[가-힣][^)]*\)|<[^>]*>|《[^》]*》|「[^」]*」|\[[^\]]*\]", " ", t)  # 한글 번역·꺾쇠 제거
    q = re.sub(r"[“”\"]", "", q)
    q = re.sub(r"\bin\s+[A-G][\s-]*(?:flat|sharp)?\s*(?:major|minor)\b", " ", q, flags=re.I)
    return norm(q)[:110]


def tokens(q):
    return set(re.findall(r"[A-Za-zÀ-ž]{4,}|\d+", q.lower()))


def ytdlp_search(q, n=6, timeout=60):
    try:
        r = subprocess.run([sys.executable, "-m", "yt_dlp", f"ytsearch{n}:{q}", "--flat-playlist", "--dump-json", "--no-warnings"],
                           capture_output=True, text=True, encoding="utf-8", timeout=timeout)
    except (subprocess.SubprocessError, OSError):
        return None
    out = []
    for line in r.stdout.splitlines():
        try:
            j = json.loads(line)
        except json.JSONDecodeError:
            continue
        out.append({"id": j.get("id"), "title": j.get("title") or "", "channel": j.get("channel") or j.get("uploader") or "",
                    "dur": j.get("duration") or 0, "views": j.get("view_count") or 0})
    return out


def score(v, q, composer):
    t = v["title"].lower()
    s = 0.0
    qt = tokens(q)
    if qt:
        s += 40 * len([x for x in qt if x in t]) / len(qt)
    if composer and composer.lower() in t:
        s += 15
    if GOOD_CH.search(v["channel"]) or GOOD_CH.search(v["title"]):
        s += 8
    if BAD_V.search(v["title"]):
        s -= 40
    d = v["dur"]
    if d < 90 or d > 90 * 60:
        s -= 30
    s += min(10, math.log10(max(v["views"], 1)) * 1.5)
    return s


def pick(q, composer, cache):
    if q not in cache:
        cache[q] = ytdlp_search(q)
    vids = cache[q]
    if not vids:
        return None
    best = max(vids, key=lambda v: score(v, q, composer))
    return best if score(best, q, composer) >= 38 else None


def segment(v):
    hm = heatmap_highlights(v["id"], top=1)
    if hm:
        h = hm[0]
        st = max(0, min(h["start"], (v["dur"] or 0) - 30))
        return st, st + 30, "heatmap"
    return 0, min(30, v["dur"] or 30), "start"


def unmatched_titles():
    d = json.loads(LIVE.read_text(encoding="utf-8"))
    cs = d["concerts"] if isinstance(d, dict) else d
    seen = {}
    for c in cs:
        for p in c["programs"]:
            if not p.get("work_slug"):
                t = norm(p["raw_title"])
                seen[t] = seen.get(t, 0) + 1
    return sorted(((t, n) for t, n in seen.items() if classical_candidate(t)), key=lambda x: -x[1])


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--sample", action="store_true", help="--limit 개를 빈도순이 아니라 고르게 뽑는다(품질 점검용)")
    args = ap.parse_args(argv)
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.exists() else {}
    out = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    comp = {c["slug"]: c["name_en"] for c in load_composers()}
    todo = [(t, n) for t, n in unmatched_titles() if t not in out]
    if args.limit:
        todo = todo[:: max(1, len(todo) // args.limit)][: args.limit] if args.sample else todo[: args.limit]
    print(f"대상 {len(todo)}곡", flush=True)

    def work(item):
        t, n = item
        slugs = detect_composers(t)
        cname = comp.get(slugs[0]) if slugs else None
        q = clean_query(t)
        v = pick(q, cname, cache)
        if not v:
            return t, {"status": "no_video", "composer": slugs[0] if slugs else None, "query": q}
        st, en, src = segment(v)
        return t, {"status": "ok", "composer": slugs[0] if slugs else None, "query": q, "video_id": v["id"], "video_title": v["title"],
                   "channel": v["channel"], "duration_sec": v["dur"], "start": st, "end": en, "source": src}

    done = 0
    with ThreadPoolExecutor(args.workers) as ex:
        for t, rec in ex.map(work, todo):
            out[t] = rec
            done += 1
            if done % 10 == 0:
                OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
                CACHE.parent.mkdir(parents=True, exist_ok=True)
                CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
                print(f"  {done}/{len(todo)}", flush=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    CACHE.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")
    ok = sum(1 for r in out.values() if r["status"] == "ok")
    print(f"[완료] 영상 지정 {ok}/{len(out)}")


if __name__ == "__main__":
    main()
