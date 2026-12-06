#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""KOPIS(공연예술통합전산망) Open API 에서 클래식(CCCA) 공연을 수집한다.

수집 범위(--scope 또는 환경변수 KOPIS_SCOPE, 기본 metro)
  major  국내 주요 클래식 전용홀(예술의전당, 롯데콘서트홀, 세종문화회관, LG아트센터, 부천아트센터,
         통영국제음악당, 대구콘서트하우스 등)의 공연만 (전국 조회 후 공연장으로 필터)
  metro  서울·경기·인천 전체 클래식(CCCA) 공연
  all    전국 전체 클래식(CCCA) 공연

저장 필드(concerts 테이블 컬럼 + 수집 보조 필드)
  venue / region(서울·경기·부산 …) / is_major_hall / booking_links([{provider, url}]) /
  styurls(상세 소개 이미지 URL, 최대 3장 -> normalize_programs 의 Vision 폴백이 사용) / raw_program_text / source

출력: data/raw/kopis_concerts.json

사용 예)
  python pipeline/fetch_kopis.py                         # 오늘 ~ 90일 후, 서울·경기·인천
  python pipeline/fetch_kopis.py --scope major           # 주요 콘서트홀만
  python pipeline/fetch_kopis.py --scope all --limit 50  # 전국, 테스트용 50건
  python pipeline/fetch_kopis.py --from 2026-12-01 --to 2027-03-31

주의
 - KOPIS 목록 API 는 조회 기간이 최대 31일이라 30일 단위로 나눠 호출한다.
 - 공연마다 상세 API 를 1번씩 호출하므로 범위가 넓을수록(all) 오래 걸린다. --limit / --sleep 으로 조절한다.
 - 프로그램(곡목)은 KOPIS 상세의 소개글(sty)에만 들어 있는 경우가 많고, 상세 이미지(styurls)로만 제공되기도 한다.
   그런 공연은 normalize_programs.py --enable-vision 으로 이미지에서 곡목을 읽거나,
   data/manual_programs.json 으로 직접 보충할 수 있다 (README 참고).
"""
import argparse
import html
import os
import re
import sys
import time
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta
from urllib.parse import urlparse

import requests

from common import KST, RAW_DIR, env, load_env, write_json

DEFAULT_BASE = "http://www.kopis.or.kr/openApi/restful"
DEFAULT_OUT = RAW_DIR / "kopis_concerts.json"
DEFAULT_TIME = "19:30"

SCOPES = ("major", "metro", "all")
DEFAULT_SCOPE = "metro"
MAX_STYURLS = 3


# ------------------------------------------------------------------ http / xml
class KopisError(RuntimeError):
    pass


UA = {"User-Agent": "classicpick-pipeline/0.1"}  # 기본 python-requests UA 는 KOPIS 가 400 으로 차단


def kopis_get(base, path, params, retries=3, timeout=30):
    """KOPIS GET -> XML Element (재시도 + 에러 응답 검사)."""
    url = f"{base.rstrip('/')}/{path.lstrip('/')}"
    last = None
    for attempt in range(1, retries + 1):
        try:
            r = requests.get(url, params=params, timeout=timeout, headers=UA)
            if r.status_code != 200:
                raise KopisError(f"HTTP {r.status_code}: {r.text[:200]}")
            root = ET.fromstring(r.content)
            code = root.findtext(".//returncode")
            if code is not None and code.strip() not in ("", "00"):
                raise KopisError(f"KOPIS 오류 returncode={code} errmsg={root.findtext('.//errmsg')}")
            return root
        except (requests.RequestException, ET.ParseError, KopisError) as e:
            last = e
            if isinstance(e, KopisError) and "returncode" in str(e):
                break  # 키 오류 등은 재시도해도 소용없음
            time.sleep(1.5 * attempt)
    raise KopisError(f"{url} 호출 실패: {last}")


def element_to_dict(el):
    """<db> 한 개를 dict 로. 말단 태그는 문자열, relates/styurls 는 리스트로."""
    d = {}
    for child in el:
        if child.tag == "relates":
            d["relates"] = [{"name": (r.findtext("relatenm") or "").strip(),
                             "url": (r.findtext("relateurl") or "").strip()}
                            for r in child.findall("relate")]
        elif child.tag == "styurls":
            d["styurls"] = [(u.text or "").strip() for u in child.findall("styurl")]
        elif len(child) == 0:
            d[child.tag] = (child.text or "").strip()
    return d


# ------------------------------------------------------------------ 목록 / 상세
def daterange_chunks(start: date, end: date, days=30):
    cur = start
    while cur <= end:
        nxt = min(cur + timedelta(days=days - 1), end)
        yield cur, nxt
        cur = nxt + timedelta(days=1)


def fetch_list(base, api_key, start: date, end: date, rows=100, signgucode="11", sleep=0.3):
    """signgucode: 시도 코드 하나, 코드 리스트/튜플, 또는 None/"" (전국). 결과는 mt20id 기준 중복 제거."""
    codes = signgucode if isinstance(signgucode, (list, tuple)) else [signgucode]
    items = {}
    for code in codes:
        for s, e in daterange_chunks(start, end):
            page = 1
            while True:
                params = {"service": api_key, "stdate": s.strftime("%Y%m%d"), "eddate": e.strftime("%Y%m%d"),
                          "cpage": page, "rows": rows, "shcate": "CCCA"}
                if code:
                    params["signgucode"] = code
                root = kopis_get(base, "pblprfr", params)
                dbs = [element_to_dict(db) for db in root.findall("db")]
                for it in dbs:
                    if it.get("mt20id"):
                        items[it["mt20id"]] = it
                if len(dbs) < rows:
                    break
                page += 1
                time.sleep(sleep)
            time.sleep(sleep)
    return list(items.values())


def fetch_detail(base, api_key, mt20id):
    root = kopis_get(base, f"pblprfr/{mt20id}", {"service": api_key})
    db = root.find("db")
    return element_to_dict(db) if db is not None else {}


# ------------------------------------------------------------------ 범위 / 지역 / 공연장
# KOPIS 시도 코드: 11 서울, 41 경기, 28 인천
METRO_SIGNGUCODES = ("11", "41", "28")
METRO_REGIONS = frozenset({"서울", "경기", "인천"})

_REGION_ALIASES = {
    "서울": "서울", "부산": "부산", "대구": "대구", "인천": "인천", "광주": "광주", "대전": "대전", "울산": "울산",
    "세종": "세종", "경기": "경기", "강원": "강원", "충북": "충북", "충남": "충남", "전북": "전북", "전남": "전남",
    "경북": "경북", "경남": "경남", "제주": "제주",
    "충청북도": "충북", "충청남도": "충남", "전라북도": "전북", "전북특별자치도": "전북", "전라남도": "전남",
    "경상북도": "경북", "경상남도": "경남", "강원특별자치도": "강원", "제주특별자치도": "제주",
}


def normalize_region(area):
    """'서울특별시' / '경기도' / '서울' / '충청북도' -> '서울' / '경기' / '서울' / '충북'. 알 수 없으면 None."""
    s = re.sub(r"\s+", "", area or "")
    if not s:
        return None
    if s in _REGION_ALIASES:
        return _REGION_ALIASES[s]
    s2 = re.sub(r"(특별자치시|특별자치도|특별시|광역시|도)$", "", s)
    return _REGION_ALIASES.get(s2, s2 or None)


# 주요 클래식 전용홀: 공연시설명(공백 제거, 대소문자 무시)에 아래 문자열이 들어 있으면 주요 콘서트홀.
# 더 추가하려면 환경변수 KOPIS_MAJOR_HALLS="이름1,이름2" 를 쓰면 된다.
MAJOR_HALLS = ("롯데콘서트홀", "예술의전당", "세종문화회관", "LG아트센터", "부천아트센터", "통영국제음악당",
               "대구콘서트하우스", "성남아트센터", "고양아람누리")


def _major_keys():
    extra = [x.strip() for x in (env("KOPIS_MAJOR_HALLS", "") or "").split(",") if x.strip()]
    return [re.sub(r"\s+", "", k).lower() for k in (*MAJOR_HALLS, *extra)]


def is_major_hall(fcltynm):
    s = re.sub(r"\s+", "", fcltynm or "").lower()
    return bool(s) and any(k in s for k in _major_keys())


def venue_name(fcltynm):
    """공연시설명 -> 화면에 보여줄 공연장 이름.
    '예술의전당 (콘서트홀)' -> '예술의전당 콘서트홀', '롯데콘서트홀 (롯데콘서트홀)' -> '롯데콘서트홀',
    '세종문화회관 (대극장)' -> '세종문화회관 대극장'"""
    s = re.sub(r"\s+", " ", (fcltynm or "")).strip()
    if "롯데콘서트홀" in s.replace(" ", ""):
        return "롯데콘서트홀"
    m = re.match(r"^(?P<base>[^(（]*)[(（](?P<sub>[^)）]*)[)）]\s*(?P<rest>.*)$", s)
    if not m:
        return s
    base, sub = m.group("base").strip(), m.group("sub").strip()
    if sub and sub not in base and base not in sub:
        return f"{base} {sub}".strip()
    return (base if len(base) >= len(sub) else sub) or s


def resolve_scope(cli_value=None):
    scope = (cli_value or env("KOPIS_SCOPE", DEFAULT_SCOPE) or DEFAULT_SCOPE).strip().lower()
    if scope not in SCOPES:
        sys.exit(f"[오류] KOPIS_SCOPE/--scope 는 {' | '.join(SCOPES)} 중 하나여야 합니다 (입력: {scope!r}).")
    return scope


def list_signgucodes(scope):
    """목록 API 조회에 쓸 시도 코드들 (None = 전국). KOPIS_SIGNGUCODE 가 설정돼 있으면 그 값(쉼표 구분)이 우선."""
    override = os.environ.get("KOPIS_SIGNGUCODE")
    if override is not None and override.strip():
        return [c.strip() for c in override.split(",") if c.strip()]
    return list(METRO_SIGNGUCODES) if scope == "metro" else [None]


def in_scope(scope, region, major):
    if scope == "major":
        return bool(major)
    if scope == "metro":
        return region is None or region in METRO_REGIONS     # 지역 정보가 없으면 API 의 시도 코드 필터를 믿는다
    return True


# ------------------------------------------------------------------ 예매처 링크 (relates)
# (표시 이름, 이름 패턴, 호스트 패턴, 정렬 순위)  -- 위에서부터 먼저 맞는 규칙 사용
_PROVIDERS = [
    ("NOL 티켓", r"인터파크|interpark|\bnol\b|놀\s*티켓", r"(^|\.)(interpark\.com|nol\.com)$", 0),
    ("예스24", r"예스\s*24|yes\s*24", r"(^|\.)yes24\.com$", 1),
    ("티켓링크", r"티켓\s*링크|ticketlink", r"(^|\.)ticketlink\.co\.kr$", 2),
    ("멜론티켓", r"멜론|melon", r"(^|\.)melon\.com$", 3),
    ("예술의전당", None, r"(^|\.)(sacticket\.co\.kr|sac\.or\.kr)$", 4),
    ("롯데콘서트홀", None, r"(^|\.)lotteconcerthall\.com$", 4),
    ("세종문화회관", None, r"(^|\.)sejongpac\.or\.kr$", 4),
    ("LG아트센터", None, r"(^|\.)lgart\.com$", 4),
]


def _clean_url(u):
    u = html.unescape((u or "").strip())
    p = urlparse(u)
    if p.scheme not in ("http", "https") or not p.netloc:
        return None
    return u


def _url_key(u):
    p = urlparse(u)
    return (p.netloc.lower(), p.path.rstrip("/"), p.query)


def normalize_booking_links(relates):
    """KOPIS relates([{name,url}]) -> [{provider, url}]
    예매처 이름을 NOL 티켓/예스24/티켓링크/멜론티켓/공연장 공식 사이트 등으로 정규화하고,
    http(s) 가 아닌 링크·같은 URL·같은 예매처 중복은 제거한다. 순서: NOL, 예스24, 티켓링크, 멜론, 공연장, 기타."""
    out, seen_urls, seen_providers = [], set(), set()
    for idx, r in enumerate(relates or []):
        url = _clean_url(r.get("url"))
        if not url:
            continue
        name = re.sub(r"\s+", " ", html.unescape(r.get("name") or "")).strip()
        host = urlparse(url).netloc.lower().split(":")[0]
        label, rank = None, 5
        for lab, name_pat, host_pat, rk in _PROVIDERS:
            if (name_pat and re.search(name_pat, name, re.I)) or re.search(host_pat, host):
                label, rank = lab, rk
                break
        if label is None:
            label = name or re.sub(r"^www\.", "", host) or "예매처"
        key = _url_key(url)
        if key in seen_urls or label in seen_providers:
            continue
        seen_urls.add(key)
        seen_providers.add(label)
        out.append((rank, idx, {"provider": label, "url": url}))
    return [x[2] for x in sorted(out, key=lambda t: (t[0], t[1]))]


def normalize_styurls(urls, limit=MAX_STYURLS):
    out = []
    for u in urls or []:
        u = _clean_url(u)
        if u and u not in out:
            out.append(u)
        if len(out) >= limit:
            break
    return out


# ------------------------------------------------------------------ 변환
def canonical_venue(fcltynm):
    """공연시설명 -> 대상 공연장 정규명. 대상이 아니면 None."""
    s = re.sub(r"\s+", "", fcltynm or "")
    if "롯데콘서트홀" in s:
        return "롯데콘서트홀"
    if "예술의전당" in s and "콘서트홀" in s:
        return "예술의전당 콘서트홀"
    return None


def clean_text(s):
    s = html.unescape(s or "")
    s = re.sub(r"<br\s*/?>", "\n", s, flags=re.I)
    s = re.sub(r"</p\s*>", "\n", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    s = s.replace("\r", "")
    s = re.sub(r"[ \t ]+", " ", s)
    s = re.sub(r"\n\s*\n+", "\n", s)
    return s.strip()


def parse_kopis_date(s):
    """'2026.12.12' -> date"""
    try:
        return datetime.strptime((s or "").strip(), "%Y.%m.%d").date()
    except ValueError:
        return None


def parse_start_time(dtguidance):
    """'토요일(19:30)', '화요일 ~ 금요일(20:00)' 등에서 첫 HH:MM"""
    m = re.search(r"(\d{1,2}):(\d{2})", dtguidance or "")
    if m:
        return f"{int(m.group(1)):02d}:{m.group(2)}"
    return DEFAULT_TIME


def parse_performers(prfcast, prfcrew):
    out, seen = [], set()
    for text in (prfcrew, prfcast):
        for part in re.split(r"[,，、\n]", text or ""):
            part = re.sub(r"\s*(외|등)$", "", part.strip())
            if not part or part in ("외", "등"):
                continue
            name, role = part, None
            m = re.match(r"^(?P<role>[가-힣A-Za-z ]{1,12})\s*[:：]\s*(?P<name>.+)$", part)
            m2 = re.match(r"^(?P<name>.+?)\s*[\(（](?P<role>[^)）]+)[\)）]$", part)
            if m:
                name, role = m.group("name").strip(), m.group("role").strip()
            elif m2:
                name, role = m2.group("name").strip(), m2.group("role").strip()
            if name and name not in seen:
                seen.add(name)
                out.append({"name": name, "role": role})
    return out


def build_concert(list_item, detail, venue=None):
    """목록 항목 + 상세(detail) -> concerts 행.  venue 를 생략하면 공연시설명(fcltynm)에서 만든다."""
    d = {**list_item, **{k: v for k, v in detail.items() if v not in ("", None, [])}}
    start_d = parse_kopis_date(d.get("prfpdfrom"))
    end_d = parse_kopis_date(d.get("prfpdto"))
    if start_d is None:
        return None
    hh, mm = parse_start_time(d.get("dtguidance")).split(":")
    concert_dt = datetime(start_d.year, start_d.month, start_d.day, int(hh), int(mm), tzinfo=KST)
    fclty = d.get("fcltynm")
    return {
        "kopis_id": d["mt20id"],
        "title": clean_text(d.get("prfnm")),
        "venue": venue or venue_name(fclty),
        "region": normalize_region(d.get("area")),
        "is_major_hall": is_major_hall(fclty),
        "concert_date": concert_dt.isoformat(),
        "run_end_date": end_d.isoformat() if end_d and end_d != start_d else None,
        "performers": parse_performers(d.get("prfcast"), d.get("prfcrew")),
        "poster_url": d.get("poster") or None,
        "price_info": clean_text(d.get("pcseguidance")) or None,
        "booking_links": normalize_booking_links(d.get("relates")),
        "styurls": normalize_styurls(d.get("styurls")),
        "raw_program_text": clean_text(d.get("sty")),
        "source": {
            "fcltynm": fclty, "area": d.get("area"), "prfpdfrom": d.get("prfpdfrom"), "prfpdto": d.get("prfpdto"),
            "dtguidance": d.get("dtguidance"), "prfstate": d.get("prfstate"),
        },
    }


# ------------------------------------------------------------------ main
def main(argv=None):
    load_env()
    ap = argparse.ArgumentParser(description="KOPIS 클래식 공연 수집 (범위: major | metro | all)")
    ap.add_argument("--scope", choices=SCOPES,
                    help="수집 범위. 기본: 환경변수 KOPIS_SCOPE, 없으면 metro "
                         "(major=주요 콘서트홀, metro=서울·경기·인천, all=전국)")
    ap.add_argument("--from", dest="start", help="시작일 YYYY-MM-DD (기본: 오늘)")
    ap.add_argument("--to", dest="end", help="종료일 YYYY-MM-DD (기본: 시작일 + 90일)")
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    ap.add_argument("--rows", type=int, default=100, help="페이지당 건수 (기본 100)")
    ap.add_argument("--sleep", type=float, default=0.3, help="호출 간 대기 초")
    ap.add_argument("--limit", type=int, default=0, help="상세 조회 최대 건수 (0=제한 없음)")
    args = ap.parse_args(argv)

    api_key = env("KOPIS_API_KEY", required=True)
    base = env("KOPIS_BASE_URL", DEFAULT_BASE)
    scope = resolve_scope(args.scope)
    codes = list_signgucodes(scope)

    start = datetime.strptime(args.start, "%Y-%m-%d").date() if args.start else datetime.now(KST).date()
    end = datetime.strptime(args.end, "%Y-%m-%d").date() if args.end else start + timedelta(days=90)
    if end < start:
        sys.exit("[오류] --to 가 --from 보다 빠릅니다.")

    where = "전국" if codes == [None] else "시도코드 " + ",".join(c or "전국" for c in codes)
    print(f"[KOPIS] {start} ~ {end} 클래식(CCCA) 목록 조회 (scope={scope}, {where}) ...")
    items = fetch_list(base, api_key, start, end, rows=args.rows, signgucode=codes, sleep=args.sleep)
    targets = []
    for it in items:
        if in_scope(scope, normalize_region(it.get("area")), is_major_hall(it.get("fcltynm"))):
            targets.append(it)
    print(f"[KOPIS] 전체 {len(items)}건 중 scope={scope} 대상 {len(targets)}건")
    if args.limit:
        targets = targets[:args.limit]

    concerts = []
    for i, it in enumerate(targets, 1):
        try:
            detail = fetch_detail(base, api_key, it["mt20id"])
        except KopisError as e:
            print(f"  ! {it['mt20id']} 상세 조회 실패, 목록 정보만 사용: {e}")
            detail = {}
        c = build_concert(it, detail)
        if c and not in_scope(scope, c["region"], c["is_major_hall"]):    # 상세의 지역이 목록과 다른 경우
            c = None
            print(f"  [{i}/{len(targets)}] {it['mt20id']} (범위 밖, 건너뜀)")
        elif c:
            concerts.append(c)
            print(f"  [{i}/{len(targets)}] {it['mt20id']} {c['title']}")
        else:
            print(f"  [{i}/{len(targets)}] {it['mt20id']} (날짜 파싱 실패, 건너뜀)")
        time.sleep(args.sleep)

    concerts.sort(key=lambda c: c["concert_date"])
    write_json(args.out, concerts)
    empty = [c for c in concerts if not c["raw_program_text"]]
    with_img = sum(1 for c in empty if c["styurls"])
    n_major = sum(1 for c in concerts if c["is_major_hall"])
    print(f"[완료] {len(concerts)}건 저장 (주요 콘서트홀 {n_major}건, 예매처 링크 있음 "
          f"{sum(1 for c in concerts if c['booking_links'])}건) -> {args.out}")
    if empty:
        print(f"[안내] {len(empty)}건은 소개글(sty)이 비어 곡목이 없습니다 (상세 이미지가 있는 공연 {with_img}건). "
              "normalize_programs.py --enable-vision 으로 이미지에서 읽거나 data/manual_programs.json 으로 보충하세요.")


if __name__ == "__main__":
    main()
