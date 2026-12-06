# -*- coding: utf-8 -*-
"""파이프라인 공통 유틸: 경로, .env 로딩, JSON 입출력, Supabase REST 클라이언트.

supabase-py 대신 PostgREST REST API 를 requests 로 직접 호출한다.
 - 의존성이 requests / python-dotenv 두 개뿐이라 설치가 단순하고
 - 로컬 가짜 서버로 end-to-end 테스트가 가능하다.
"""
import json
import os
import sys
from datetime import timedelta, timezone
from pathlib import Path

import requests

PIPELINE_DIR = Path(__file__).resolve().parent
ROOT = PIPELINE_DIR.parent
DATA_DIR = ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
MASTER_JSON = DATA_DIR / "master_works_150.json"
MASTER_CSV = DATA_DIR / "master_works_150.csv"
MANUAL_PROGRAMS_JSON = DATA_DIR / "manual_programs.json"

KST = timezone(timedelta(hours=9))

# 입문자용 표준 분위기 태그 (곡당 1~3개). 바꾸면 아래도 함께 고쳐야 합니다 (scripts/validate_data.py 가 일치 여부를 검사):
#   supabase/schema.sql(master_works_mood_tags_values) · web/src/lib/mood.ts
MOOD_TAGS = ["웅장한", "서정적·감동", "드라마틱·비장한", "경쾌·화려한", "몽환·신비", "영화 OST 같은", "차분·위로"]
MOOD_TAGS_MIN = 1
MOOD_TAGS_MAX = 3
MOOD_TAGS_JSON = DATA_DIR / "mood_tags.json"


# ------------------------------------------------------------------ env
def load_env():
    """pipeline/.env, 프로젝트 루트 .env 순으로 읽는다 (이미 설정된 환경변수는 덮어쓰지 않음)."""
    candidates = [PIPELINE_DIR / ".env", ROOT / ".env"]
    try:
        from dotenv import load_dotenv  # type: ignore
        for p in candidates:
            if p.exists():
                load_dotenv(p, override=False)
        return
    except ImportError:
        pass
    for p in candidates:  # python-dotenv 가 없을 때의 최소 파서
        if not p.exists():
            continue
        for line in p.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def env(name, default=None, required=False):
    v = os.environ.get(name)
    if v is None or v.strip() == "":
        if required:
            sys.exit(f"[오류] 환경변수 {name} 가 설정되지 않았습니다. pipeline/.env 를 확인하세요 (.env.example 참고).")
        return default
    return v.strip()


# ------------------------------------------------------------------ json io
def read_json(path):
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


def write_json(path, obj):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
        f.write("\n")


def load_concerts(path):
    """수집 결과(list) 또는 목업({"concerts": [...]}) 모두 지원."""
    data = read_json(path)
    if isinstance(data, dict):
        data = data.get("concerts", [])
    return data


def chunked(seq, n):
    for i in range(0, len(seq), n):
        yield seq[i:i + n]


# ------------------------------------------------------------------ supabase (PostgREST)
class SupabaseREST:
    def __init__(self, url=None, service_key=None, timeout=30):
        self.url = (url or env("SUPABASE_URL", required=True)).rstrip("/")
        self.key = service_key or env("SUPABASE_SERVICE_ROLE_KEY", required=True)
        self.timeout = timeout
        self.session = requests.Session()

    def _headers(self, prefer=None):
        h = {
            "apikey": self.key,
            "Authorization": f"Bearer {self.key}",
            "Content-Type": "application/json",
        }
        if prefer:
            h["Prefer"] = prefer
        return h

    def _check(self, resp, what):
        if resp.status_code >= 300:
            raise RuntimeError(f"Supabase {what} 실패 (HTTP {resp.status_code}): {resp.text[:800]}")
        return resp

    def select(self, table, columns="*", page_size=1000, **filters):
        out, offset = [], 0
        while True:
            params = {"select": columns, "limit": page_size, "offset": offset}
            params.update(filters)
            r = self.session.get(f"{self.url}/rest/v1/{table}", headers=self._headers(),
                                 params=params, timeout=self.timeout)
            rows = self._check(r, f"select {table}").json()
            out.extend(rows)
            if len(rows) < page_size:
                return out
            offset += page_size

    def upsert(self, table, rows, on_conflict, ignore_duplicates=False, returning=False):
        """rows 의 모든 dict 는 같은 키 집합이어야 한다 (PostgREST bulk 요구사항)."""
        if not rows:
            return []
        resolution = "ignore-duplicates" if ignore_duplicates else "merge-duplicates"
        prefer = f"resolution={resolution},return={'representation' if returning else 'minimal'}"
        r = self.session.post(f"{self.url}/rest/v1/{table}", headers=self._headers(prefer),
                              params={"on_conflict": on_conflict},
                              data=json.dumps(rows, ensure_ascii=False).encode("utf-8"),
                              timeout=self.timeout)
        self._check(r, f"upsert {table}")
        return r.json() if returning and r.text else []

    def insert(self, table, rows, returning=False):
        if not rows:
            return []
        prefer = f"return={'representation' if returning else 'minimal'}"
        r = self.session.post(f"{self.url}/rest/v1/{table}", headers=self._headers(prefer),
                              data=json.dumps(rows, ensure_ascii=False).encode("utf-8"),
                              timeout=self.timeout)
        self._check(r, f"insert {table}")
        return r.json() if returning and r.text else []

    def delete(self, table, **filters):
        """filters 예: concert_id="in.(uuid1,uuid2)" """
        if not filters:
            raise ValueError("조건 없는 delete 는 허용하지 않습니다.")
        r = self.session.delete(f"{self.url}/rest/v1/{table}", headers=self._headers("return=minimal"),
                                params=filters, timeout=self.timeout)
        self._check(r, f"delete {table}")
