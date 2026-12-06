"""공연 제목·곡목 텍스트에서 작곡가를 찾는다 (data/composers.json 사전 기반, 규칙 매칭만 사용 — 추측·생성 없음).
한글 이름은 앞에 한글이 붙지 않고(플레이리스트 ≠ 리스트), 뒤는 한글이 아니거나 조사일 때만 인정한다."""
import json
import re
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PARTICLES = "의와과를을가는은도로에으이만까"
# 한글 이름 뒤에 이어지면 다른 낱말인 경우 (프랑크푸르트, 포레스트)
NOT_AFTER = ("푸르트", "스트")


@lru_cache(maxsize=1)
def load_composers():
    return json.loads((ROOT / "data" / "composers.json").read_text(encoding="utf-8"))["composers"]


@lru_cache(maxsize=1)
def _patterns():
    out = []
    for c in load_composers():
        ko = [
            re.compile(r"(?<![가-힣])" + re.escape(a) + r"(?![가-힣])|(?<![가-힣])" + re.escape(a) + r"(?=[" + PARTICLES + r"](?![가-힣]))")
            for a in c["aliases_ko"]
        ]
        en = [re.compile(r"(?<![A-Za-z])" + re.escape(a) + r"(?![A-Za-z])", re.I) for a in c["aliases_en"]]
        out.append((c["slug"], ko + en))
    return out


def detect_composers(*texts):
    """텍스트들에서 등장한 작곡가 slug 목록 (사전 순서 고정)"""
    t = " ".join(x for x in texts if x)
    return [slug for slug, pats in _patterns() if any(p.search(t) for p in pats)]
