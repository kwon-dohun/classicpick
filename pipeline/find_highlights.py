#!/usr/bin/env python3
"""마스터 곡별 YouTube 하이라이트 '후보'를 찾아 data/highlight_candidates.json 에 저장한다.

원칙
  - 영상 ID 는 YouTube Data API 가 돌려준 실제 영상만 쓴다 (임베드 가능·공개 여부까지 API 로 검증). 지어내지 않는다.
  - 마스터(master_works_150.json)는 건드리지 않는다. 사람이 tools/curator.html 에서 후보를 듣고 승인한 것만 반영한다.
  - 구간(시작·끝)은 근거가 있을 때만 제안한다: (1) 영상 설명란 챕터 중 대상 악장 챕터, (2) 그 악장만 담긴 영상.
    근거가 없으면 timing="manual" 로 두고 구간은 비워 둔다.

사전 설치(히트맵용, 로컬 전용): py -m pip install yt-dlp
쿼터: search.list 는 호출당 100유닛(하루 1만 유닛 ≈ 90곡). 결과는 data/processed/yt_cache.json 에 캐시되어 이어서 실행하면 된다.
  py pipeline/find_highlights.py --max-search 90
"""
import argparse
import json
import math
import re
import subprocess
import sys
import time
from pathlib import Path

import requests

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import ROOT, env, load_env, read_json, write_json  # noqa: E402

API = "https://www.googleapis.com/youtube/v3"
MASTER = ROOT / "data" / "master_works_150.json"
OUT = ROOT / "data" / "highlight_candidates.json"
CACHE = ROOT / "data" / "processed" / "yt_cache.json"
HIGHLIGHT_SEC = 30  # 서비스 UX: 30초 먼저 듣기

GOOD_CHANNEL = re.compile(
    r"orchestra|philharmon|symphon|sinfonie|concertgebouw|gewandhaus|deutsche grammophon|medici|warner classics|sony classical|"
    r"euroarts|arte concert|nhk|bbc|berliner|wiener|decca|naxos|harmonia mundi|mariinsky|proms|royal|opera|festival",
    re.I,
)
BAD_TITLE = re.compile(
    r"reaction|tutorial|karaoke|midi|8d|lofi|lo-fi|cover|piano version|arr\.|arrangement|synthes|guitar|ringtone|shorts|slowed|nightcore",
    re.I,
)
ROMAN = {1: "I", 2: "II", 3: "III", 4: "IV", 5: "V", 6: "VI"}
TS = re.compile(r"^\s*[\[(]?(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[\])]?\s*[-–—.:|)]*\s*(.*\S)?\s*$")


def yt(path, params, key):
    r = requests.get(f"{API}/{path}", params={**params, "key": key}, timeout=30)
    if r.status_code != 200:
        raise RuntimeError(f"YouTube API {r.status_code}: {r.text[:300]}")
    return r.json()


def iso_seconds(d):
    m = re.fullmatch(r"P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", d or "")
    if not m:
        return 0
    h, mi, s = (int(x or 0) for x in m.groups())
    return h * 3600 + mi * 60 + s


def parse_chapters(desc):
    out = []
    for line in (desc or "").splitlines():
        m = TS.match(line)
        if m:
            h, mi, s, label = m.groups()
            out.append({"sec": int(h or 0) * 3600 + int(mi) * 60 + int(s), "label": (label or "").strip()})
    out.sort(key=lambda c: c["sec"])
    out = [c for i, c in enumerate(out) if i == 0 or c["sec"] > out[i - 1]["sec"]]
    # 첫 챕터가 0초 근처이고 2개 이상일 때만 '챕터 목록'으로 신뢰
    return out if len(out) >= 2 and out[0]["sec"] <= 5 else []


def target_movement(work):
    """하이라이트가 '시작' 지점인 악장 번호. 끝·마지막 등 시작이 아닌 지시면 None."""
    guide = work["highlight_cue_guide"]
    m = re.search(r"(\d)\s*악장", work["highlight_label"] + " " + guide)
    if not m or re.search(r"끝|마지막|소멸|종결", guide.split("—")[0]):
        return None
    return int(m.group(1))


def movement_regex(n):
    words = {1: "first|1st", 2: "second|2nd", 3: "third|3rd", 4: "fourth|4th|finale"}.get(n, str(n))
    roman = ROMAN.get(n, str(n))
    return re.compile(
        rf"(?<![A-Za-z0-9]){roman}(?![A-Za-z0-9])|(?<!\d){n}\s*(?:악장|\.|st|nd|rd|th|\))|\b(?:{words})\b|movement\s*{n}", re.I
    )


def work_tokens(work):
    t = work["title_en"]
    num = re.search(r"No\.?\s*(\d+)", t, re.I)
    key = re.search(r"in ([A-G][- ]?(?:flat|sharp)?\s*(?:major|minor))", t, re.I)
    return (num.group(1) if num else None), (key.group(1).lower() if key else None)


def score(work, v):
    s, why = 0, []
    sn, ct, st = v["snippet"], v["contentDetails"], v["statistics"]
    title = sn["title"]
    last = re.split(r"[ -]", work["composer_en"].strip())[-1].lower()
    if last in title.lower() or last[:5] in title.lower():
        s += 25
        why.append("작곡가")
    num, key = work_tokens(work)
    if num and re.search(rf"(?<!\d){num}(?!\d)", title):
        s += 20
        why.append(f"번호{num}")
    if key and key.replace("-", " ") in title.lower().replace("-", " "):
        s += 10
        why.append("조성")
    if GOOD_CHANNEL.search(sn.get("channelTitle", "")):
        s += 15
        why.append("공신력 채널/단체")
    views = int(st.get("viewCount", 0) or 0)
    s += min(10, int(math.log10(views + 1) * 1.6))
    dur = iso_seconds(ct.get("duration"))
    if dur < 120 or dur > 3 * 3600:
        s -= 25
        why.append("길이 부적합")
    if BAD_TITLE.search(title):
        s -= 40
        why.append("편곡/비공식 키워드")
    return max(0, min(100, s)), why, dur


def propose_timing(work, v, dur):
    n = target_movement(work)
    if n is None:
        return {"timing": "manual", "reason": "하이라이트가 악장 '시작'이 아님 — 직접 지정"}
    chapters = parse_chapters(v["snippet"].get("description"))
    rx = movement_regex(n)
    hit = [c for c in chapters if rx.search(c["label"])]
    if hit:
        c = hit[0]
        nxt = next((x["sec"] for x in chapters if x["sec"] > c["sec"]), c["sec"] + HIGHLIGHT_SEC)
        return {"timing": "chapter", "start": c["sec"], "end": min(c["sec"] + HIGHLIGHT_SEC, nxt), "chapter": c["label"]}
    if dur <= 25 * 60 and rx.search(v["snippet"]["title"]):
        return {"timing": "movement_video", "start": 0, "end": HIGHLIGHT_SEC, "reason": "해당 악장만 담긴 영상으로 추정 — 들어보고 확인"}
    return {"timing": "manual", "reason": "챕터 없음 — 직접 지정"}


def heatmap_highlights(video_id, top=3, timeout=90, window=None):
    """YouTube '가장 많이 다시 본 구간'(Most Replayed) 히트맵의 상위 봉우리 → [{start, end, value}].
    yt-dlp 로 메타데이터(JSON)만 읽는다(영상 다운로드 없음). 히트맵이 없거나 실패하면 [].
    영상 맨 앞은 '다들 처음부터 본다'는 편향으로 항상 높아서 앞 3% 는 봉우리 후보에서 뺀다."""
    try:
        r = subprocess.run(
            [sys.executable, "-m", "yt_dlp", "--skip-download", "--dump-json", "--no-warnings", f"https://www.youtube.com/watch?v={video_id}"],
            capture_output=True, text=True, encoding="utf-8", timeout=timeout,
        )
        hm = (json.loads(r.stdout).get("heatmap") or []) if r.returncode == 0 and r.stdout.strip() else []
    except (subprocess.SubprocessError, json.JSONDecodeError, OSError):
        return []
    n = len(hm)
    if n < 10:
        return []
    val = [h["value"] for h in hm]
    lo = max(2, int(n * 0.03))
    peaks = [i for i in range(lo, n - 1) if val[i] >= val[i - 1] and val[i] >= val[i + 1]]
    if window:  # 목표 악장 구간 안의 봉우리만 (전곡 영상에서 다른 악장 봉우리에 가려지는 문제 해결)
        peaks = [i for i in peaks if window[0] <= hm[i]["start_time"] < window[1]]
    peaks.sort(key=lambda i: -val[i])
    gap = max(4, int(n * 0.06))  # 서로 6% 이상 떨어진 봉우리만 (같은 덩어리 중복 방지)
    chosen = []
    for i in peaks:
        if all(abs(i - j) >= gap for j in chosen):
            chosen.append(i)
        if len(chosen) == top:
            break
    out = []
    for i in chosen:
        l = r_ = i
        while l - 1 >= 0 and val[l - 1] >= val[i] * 0.85 and i - l < 3:
            l -= 1
        while r_ + 1 < n and val[r_ + 1] >= val[i] * 0.85 and r_ - i < 3:
            r_ += 1
        out.append({"start": int(hm[l]["start_time"]), "end": int(round(hm[r_]["end_time"])), "value": round(val[i], 2)})
    return out


CTS = re.compile(r"(?<![\d:])(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?![\d:])")


def comment_highlights(video_id, dur, key, top_comments=20, keep=8):
    """좋아요 상위 댓글 속 타임스탬프 → [{sec, likes, count, text}] (좋아요 합 순). 댓글이 막힌 영상은 [].
    사람들이 '여기가 진짜 최고'라고 적어 둔 지점이라 챕터 시작점(도입부)보다 하이라이트에 가깝다."""
    try:
        res = yt("commentThreads", {"part": "snippet", "videoId": video_id, "order": "relevance", "maxResults": 100,
                                    "textFormat": "plainText"}, key)
    except RuntimeError as e:
        if "commentsDisabled" in str(e) or " 403" in str(e) or " 404" in str(e):
            return []
        raise
    rows = []
    for it in res.get("items", []):
        sn = it["snippet"]["topLevelComment"]["snippet"]
        rows.append((int(sn.get("likeCount", 0) or 0), sn.get("textDisplay", "")))
    rows.sort(key=lambda r: -r[0])
    pts = []
    for likes, text in rows[:top_comments]:
        if len(CTS.findall(text)) >= 3:
            continue  # 'I. 0:37 II. 12:09 III. …' 같은 악장 목차 댓글은 '이 순간' 코멘트가 아님
        for m in CTS.finditer(text):
            h, mi, sec = m.groups()
            t = int(h or 0) * 3600 + int(mi) * 60 + int(sec)
            if 0 < t < dur:
                one = " ".join(text.split())
                pts.append({"sec": t, "likes": likes, "text": one[:140]})
    # 5초 안에 모인 지점은 한 후보로 합친다 (가장 좋아요 많은 댓글 문구 + 합산 좋아요)
    pts.sort(key=lambda x: x["sec"])
    merged = []
    for p in pts:
        if merged and p["sec"] - merged[-1]["sec_last"] <= 5:
            m = merged[-1]
            m["likes"] += p["likes"]
            m["count"] += 1
            m["sec_last"] = p["sec"]
            if p["likes"] > m["_best"]:
                m["_best"], m["text"], m["sec"] = p["likes"], p["text"], p["sec"]
        else:
            merged.append({"sec": p["sec"], "sec_last": p["sec"], "likes": p["likes"], "count": 1, "text": p["text"], "_best": p["likes"]})
    merged.sort(key=lambda m: -m["likes"])
    return [{"sec": m["sec"], "likes": m["likes"], "count": m["count"], "text": m["text"]} for m in merged[:keep]]


def label_movement(work):
    """곡 하이라이트가 속한 악장 번호(highlight_label 의 'N악장'). 없으면 None."""
    m = re.search(r"(\d)\s*악장", work["highlight_label"])
    return int(m.group(1)) if m else None


def comment_index_lists(video_id, key):
    """악장 목차 댓글('I. 0:37 II. 12:09 III. 22:05 IV. 27:42') → 좋아요 순 [[0,757,1325,1662], …] (3~8개, 오름차순, 첫 값 60초 이내)"""
    try:
        res = yt("commentThreads", {"part": "snippet", "videoId": video_id, "order": "relevance", "maxResults": 100,
                                    "textFormat": "plainText"}, key)
    except RuntimeError:
        return []
    rows = []
    for it in res.get("items", []):
        sn = it["snippet"]["topLevelComment"]["snippet"]
        ts = [int(h or 0) * 3600 + int(mi) * 60 + int(sec) for h, mi, sec in CTS.findall(sn.get("textDisplay", ""))]
        if 3 <= len(ts) <= 8 and ts == sorted(set(ts)) and ts[0] <= 60:
            rows.append((int(sn.get("likeCount", 0) or 0), ts))
    return [ts for _, ts in sorted(rows, key=lambda r: -r[0])]


def movement_info(work, cand, key):
    """목표 악장이 영상의 어느 구간인지: {n, range:[start,end]|None, source}.
    근거: ① 설명란 챕터 ② 그 악장만 담긴 영상 ③ 악장 목차 댓글(N번째 시각 = N악장 시작). 근거가 없으면 range=None."""
    n = label_movement(work)
    info = {"n": n, "range": None, "source": None}
    if n is None:
        return info
    dur = cand["duration_sec"]
    rx = movement_regex(n)
    items = yt("videos", {"part": "snippet", "id": cand["video_id"]}, key).get("items", [])
    chapters = parse_chapters(items[0]["snippet"].get("description")) if items else []
    hit = [c for c in chapters if rx.search(c["label"])]
    if hit:
        c = hit[0]
        nxt = next((x["sec"] for x in chapters if x["sec"] > c["sec"]), dur)
        return {**info, "range": [c["sec"], nxt], "source": "description"}
    if dur <= 25 * 60 and rx.search(cand["title"]):
        return {**info, "range": [0, dur], "source": "movement_video"}
    for ts in comment_index_lists(cand["video_id"], key):
        if len(ts) >= n:
            return {**info, "range": [ts[n - 1], ts[n] if len(ts) > n else dur], "source": "comment_index"}
    return info


def main(argv=None):
    load_env()
    ap = argparse.ArgumentParser(description="YouTube 하이라이트 후보 수집 (마스터는 수정하지 않음)")
    ap.add_argument("--max-search", type=int, default=90, help="이번 실행에서 호출할 search.list 최대 횟수 (100유닛/회)")
    ap.add_argument("--only", help="slug 하나만 처리")
    ap.add_argument("--comments-only", action="store_true", help="이미 만든 후보에 댓글 타임스탬프(comment_highlights)만 추가 (1유닛/영상)")
    ap.add_argument("--enrich-only", action="store_true", help="이미 만든 후보에 빠진 comment_highlights·heatmap_highlights 를 채움 (히트맵은 영상당 약 5초)")
    ap.add_argument("--range-heat", action="store_true", help="목표 악장 구간이 있는 전곡 영상에 구간 안 히트맵 봉우리(range_heatmap)를 채움 (영상당 약 5초)")
    ap.add_argument("--movement-only", action="store_true", help="이미 만든 후보에 목표 악장 구간(movement)만 채움 (영상당 API 2유닛)")
    args = ap.parse_args(argv)
    key = env("YOUTUBE_API_KEY", required=True)

    works = read_json(MASTER)
    cache = read_json(CACHE) if CACHE.exists() else {}
    out = read_json(OUT) if OUT.exists() else {}
    searched = 0
    if args.range_heat:
        n = 0
        for slug, cands in out.items():
            for c in cands:
                rg = (c.get("movement") or {}).get("range")
                if rg and "range_heatmap" not in c:
                    whole = (rg[1] - rg[0]) >= 0.9 * c["duration_sec"]
                    c["range_heatmap"] = [] if whole else heatmap_highlights(c["video_id"], top=2, window=rg)
                    n += 1
            write_json(OUT, out)
            print(f"  {slug}", flush=True)
        print(f"[완료] 구간 히트맵 {n}건 -> {OUT}")
        return
    if args.movement_only:
        by = {w["slug"]: w for w in works}
        n = 0
        for slug, cands in out.items():
            for c in cands:
                if "movement" not in c:
                    c["movement"] = movement_info(by[slug], c, key)
                    n += 1
            write_json(OUT, out)
        known = sum(1 for cs in out.values() for c in cs if (c.get("movement") or {}).get("range"))
        print(f"[완료] 악장 구간 계산 {n}건 (구간 확인 {known}/{sum(len(v) for v in out.values())}) -> {OUT}")
        return
    if args.comments_only or args.enrich_only:
        n = 0
        for slug, cands in out.items():
            for c in cands:
                if "comment_highlights" not in c:
                    c["comment_highlights"] = comment_highlights(c["video_id"], c["duration_sec"], key)
                    n += 1
                if args.enrich_only and "heatmap_highlights" not in c:
                    c["heatmap_highlights"] = heatmap_highlights(c["video_id"])
                    n += 1
            write_json(OUT, out)
            print(f"  {slug}", flush=True)
        print(f"[완료] 보강 {n}건 -> {OUT}")
        return
    for w in works:
        slug = w["slug"]
        if args.only and slug != args.only:
            continue
        if w.get("youtube_video_id") or slug in out:
            continue
        if slug not in cache:
            if searched >= args.max_search:
                continue
            res = yt(
                "search",
                {"part": "snippet", "type": "video", "videoEmbeddable": "true", "maxResults": 8, "q": w["youtube_search_query"]},
                key,
            )
            cache[slug] = [i["id"]["videoId"] for i in res.get("items", [])]
            searched += 1
            write_json(CACHE, cache)
            time.sleep(0.2)
        ids = cache[slug]
        if not ids:
            out[slug] = []
            continue
        vids = yt("videos", {"part": "snippet,contentDetails,statistics,status", "id": ",".join(ids)}, key).get("items", [])
        cands = []
        for v in vids:
            st = v["status"]
            if not st.get("embeddable") or st.get("privacyStatus") != "public":
                continue  # 퍼가기 불가·비공개는 후보에서 제외
            sc, why, dur = score(w, v)
            c = {
                "video_id": v["id"],
                "title": v["snippet"]["title"],
                "channel": v["snippet"]["channelTitle"],
                "duration_sec": dur,
                "views": int(v["statistics"].get("viewCount", 0) or 0),
                "score": sc,
                "why": why,
            }
            c.update(propose_timing(w, v, dur))
            cands.append(c)
        cands.sort(key=lambda c: -c["score"])
        for c in cands[:3]:  # 상위 3개만 댓글·히트맵 조회
            c["comment_highlights"] = comment_highlights(c["video_id"], c["duration_sec"], key)
            c["heatmap_highlights"] = heatmap_highlights(c["video_id"])
            c["movement"] = movement_info(w, c, key)
        cands.sort(key=lambda c: -c["score"])
        out[slug] = cands[:3]
        write_json(OUT, out)
        top = out[slug][0] if out[slug] else None
        print(f"{slug}: 후보 {len(out[slug])}개" + (f", 1순위 {top['score']}점 {top['timing']}" if top else ""))
    write_json(OUT, out)
    done = sum(1 for w in works if w["slug"] in out)
    print(f"[완료] search {searched}회(≈{searched * 100}유닛) · 후보 정리된 곡 {done}/{len(works)} -> {OUT}")


if __name__ == "__main__":
    main()
