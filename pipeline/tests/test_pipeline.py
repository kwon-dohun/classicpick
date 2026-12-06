# -*- coding: utf-8 -*-
"""파이프라인 end-to-end 테스트 (네트워크 불필요: 로컬 가짜 KOPIS / OpenAI / Gemini / Supabase 서버 사용).

실행:  python -m unittest discover -s pipeline/tests -v     (프로젝트 루트에서)
"""
import csv
import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

PIPELINE = Path(__file__).resolve().parents[1]
ROOT = PIPELINE.parent
sys.path.insert(0, str(PIPELINE))

import fetch_kopis  # noqa: E402
import import_csv_to_supabase as imp  # noqa: E402
import normalize_programs as norm  # noqa: E402
import upload_to_supabase as upl  # noqa: E402

MASTER = json.loads((ROOT / "data" / "master_works_150.json").read_text(encoding="utf-8"))
MOCK = json.loads((ROOT / "data" / "mock_concerts.json").read_text(encoding="utf-8"))["concerts"]


# ----------------------------------------------------------------- 가짜 서버
class FakeServer:
    """handler(method, path, query, body, headers) -> (status, payload, content_type)"""

    def __init__(self, handler):
        self.calls = []
        outer = self

        class H(BaseHTTPRequestHandler):
            def _do(self):
                u = urlparse(self.path)
                n = int(self.headers.get("Content-Length") or 0)
                body = self.rfile.read(n).decode("utf-8") if n else ""
                q = {k: v[0] for k, v in parse_qs(u.query).items()}
                outer.calls.append((self.command, u.path, q, body, dict(self.headers)))
                status, payload, ctype = handler(self.command, u.path, q, body, dict(self.headers))
                data = payload if isinstance(payload, bytes) else (
                    payload.encode("utf-8") if isinstance(payload, str) else json.dumps(payload).encode("utf-8"))
                self.send_response(status)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            do_GET = do_POST = do_DELETE = _do

            def log_message(self, *a):
                pass

        self.httpd = HTTPServer(("127.0.0.1", 0), H)
        self.url = f"http://127.0.0.1:{self.httpd.server_port}"
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def close(self):
        self.httpd.shutdown()
        self.httpd.server_close()


class EnvPatch:
    def __init__(self, **kw):
        self.kw, self.old = kw, {}

    def __enter__(self):
        for k, v in self.kw.items():
            self.old[k] = os.environ.get(k)
            os.environ[k] = v
        return self

    def __exit__(self, *a):
        for k, v in self.old.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v


# ----------------------------------------------------------------- 1. 매칭 품질
class MatcherTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.m = norm.Matcher(MASTER)

    def test_mock_ground_truth(self):
        """목업 공연의 원문 곡목 줄이 정답 slug 로 매핑되고, 미매핑 곡은 None 이어야 한다."""
        for c in MOCK:
            items = norm.extract_program_items(c["raw_program_text"], self.m)
            self.assertEqual(items, [p["raw_title"] for p in c["programs"]], c["kopis_id"])
            for p in c["programs"]:
                got = self.m.match(p["raw_title"])
                self.assertEqual(got.slug if got else None, p["work_slug"], p["raw_title"])

    def test_every_work_found_by_composer_plus_title(self):
        """150곡 모두 '작곡가: 곡명'(한/영) 및 별칭으로 올바르게 매핑 (오매핑 0건)."""
        for w in MASTER:
            variants = [f"{w['composer_en']}: {w['title_en']}", f"{w['composer_ko']}: {w['title_ko']}"]
            variants += [a for a in w["aliases"]
                         if norm.Feat(a, self.m.composer_keys).composers]
            for v in variants:
                got = self.m.match(v)
                self.assertIsNotNone(got, v)
                self.assertEqual(got.slug, w["slug"], v)

    def test_no_false_positives(self):
        negatives = [
            "Mozart: Don Giovanni Overture", "시벨리우스: 슬픈 왈츠 Op.44", "Beethoven: Symphony No. 10",
            "Beethoven: Piano Sonata No. 14 'Moonlight'", "차이콥스키: 교향곡 3번 D장조 Op.29",
            "Prokofiev: Romeo and Juliet Suite No. 2", "J. Strauss II: Blue Danube Waltz",
            "Mahler: Symphony No. 3", "Dvořák: Symphony No. 6", "Mozart: Piano Concerto No. 27, K.595",
            "Haydn: Symphony No. 100 'Military'", "Brahms: Violin Sonata No. 1", "Brahms: Piano Concerto No. 3",
            "Bach: Violin Concerto in A minor BWV 1041", "Leroy Anderson: Sleigh Ride",
            "교향곡 5번", "Symphony No. 5", "피아노 협주곡 2번",          # 작곡가 없는 일반 제목은 모호 -> 매핑 금지
        ]
        for t in negatives:
            self.assertIsNone(self.m.match(t), t)

    def test_spelling_variants(self):
        cases = {
            "드보르작: 교향곡 9번 신세계로부터": "dvorak-symphony-9",
            "Rachmaninov — Piano Concerto No.2, Op.18": "rachmaninoff-piano-concerto-2",
            "차이코프스키 / 바이올린 협주곡 D장조 작품 35": "tchaikovsky-violin-concerto",
            "베토벤 피협 5번 ‘황제’": "beethoven-piano-concerto-5",
            "Mozart: Symphony No. 41 in C major, K. 551 'Jupiter' - Finale": "mozart-symphony-41",
            "Brahms: Concerto for Violin and Cello": "brahms-double-concerto",
            "R. 슈트라우스: 돈 환 Op.20": None,   # 표기 변이 '돈 환' 은 1차에서 못 잡아도 오매핑은 안 됨
        }
        for text, slug in cases.items():
            got = self.m.match(text)
            if slug is None:
                self.assertTrue(got is None or got.slug == "strauss-don-juan", text)
            else:
                self.assertEqual(got.slug if got else None, slug, text)

    def test_extract_program_items_filters_noise(self):
        text = ("프로그램\n- 인터미션 -\n※ 프로그램은 사정에 따라 변경될 수 있습니다.\n공연시간 120분\n"
                "1. 브람스: 교향곡 4번 마단조 Op.98\n● Beethoven — Egmont Overture, Op. 84\n휴식\n\n안녕하세요")
        self.assertEqual(norm.extract_program_items(text, self.m),
                         ["브람스: 교향곡 4번 마단조 Op.98", "Beethoven — Egmont Overture, Op. 84"])


# ----------------------------------------------------------------- 2. LLM 2차 매핑
class LLMTests(unittest.TestCase):
    def _run(self, provider, handler):
        srv = FakeServer(handler)
        self.addCleanup(srv.close)
        tmp = tempfile.mkdtemp()
        concert = {"kopis_id": "T-1", "title": "t", "raw_program_text":
                   "Brams: 4th Sym in Em\nMozart: Don Giovanni Overture\n브람스: 교향곡 4번 마단조 Op.98\nXyz: 정체불명 곡"}
        inp = Path(tmp) / "in.json"
        inp.write_text(json.dumps([concert], ensure_ascii=False), encoding="utf-8")
        outp, outpend = Path(tmp) / "p.json", Path(tmp) / "pend.json"
        env = {"LLM_PROVIDER": provider, "OPENAI_API_KEY": "k", "GEMINI_API_KEY": "k",
               "OPENAI_BASE_URL": srv.url + "/v1", "GEMINI_BASE_URL": srv.url + "/v1beta"}
        with EnvPatch(**env):
            norm.main(["--input", str(inp), "--out-programs", str(outp), "--out-pending", str(outpend),
                       "--manual", str(Path(tmp) / "none.json")])
        return srv, json.loads(outp.read_text(encoding="utf-8")), json.loads(outpend.read_text(encoding="utf-8"))

    @staticmethod
    def _answer():
        # index 0 -> 올바른 slug / 1 -> 작곡가 충돌 slug(기각돼야 함) / 2 -> 존재하지 않는 slug / 3 -> null
        return {"results": [
            {"index": 0, "slug": "brahms-symphony-4", "confidence": 0.93, "composer_ko": "브람스"},
            {"index": 1, "slug": "beethoven-egmont-overture", "confidence": 0.99, "composer_ko": "모차르트"},
            {"index": 2, "slug": "does-not-exist", "confidence": 0.99, "composer_ko": None},
            {"index": 3, "slug": None, "confidence": 0.1, "composer_ko": None}]}

    def _check(self, programs, pending):
        progs = {p["raw_title"]: p for p in programs[0]["programs"]}
        self.assertEqual(progs["Brams: 4th Sym in Em"]["work_slug"], "brahms-symphony-4")
        self.assertEqual(progs["Brams: 4th Sym in Em"]["match_method"], "llm")
        self.assertEqual(progs["브람스: 교향곡 4번 마단조 Op.98"]["match_method"], "exact")   # 1차에서 끝난 건 LLM 미사용
        self.assertIsNone(progs["Mozart: Don Giovanni Overture"]["work_slug"])              # 충돌 slug 기각
        self.assertIsNone(progs["Xyz: 정체불명 곡"]["work_slug"])
        titles = {p["raw_title"]: p for p in pending}
        self.assertEqual(set(titles), {"Mozart: Don Giovanni Overture", "Xyz: 정체불명 곡"})
        self.assertEqual(titles["Mozart: Don Giovanni Overture"]["suggested_composer"], "모차르트")
        self.assertTrue(all(p["status"] == "PENDING" for p in pending))

    def test_openai(self):
        def h(method, path, q, body, headers):
            self.assertEqual(path, "/v1/chat/completions")
            req = json.loads(body)
            self.assertEqual(req["model"], "gpt-4o-mini")
            self.assertEqual(req["response_format"], {"type": "json_object"})
            # 1차에서 매핑된 줄은 LLM 에 보내지 않는다
            self.assertNotIn("Op.98\"}", req["messages"][1]["content"].split("INPUT LINES")[1])
            return 200, {"choices": [{"message": {"content": json.dumps(self._answer())}}]}, "application/json"
        srv, programs, pending = self._run("openai", h)
        self.assertEqual(len(srv.calls), 1)
        self.assertEqual(srv.calls[0][4].get("Authorization"), "Bearer k")
        self._check(programs, pending)

    def test_gemini(self):
        def h(method, path, q, body, headers):
            self.assertEqual(path, "/v1beta/models/gemini-2.5-flash-lite:generateContent")
            req = json.loads(body)
            self.assertEqual(req["generationConfig"]["responseMimeType"], "application/json")
            text = "```json\n" + json.dumps(self._answer()) + "\n```"      # 코드펜스가 붙어도 파싱돼야 함
            return 200, {"candidates": [{"content": {"parts": [{"text": text}]}}]}, "application/json"
        srv, programs, pending = self._run("gemini", h)
        self.assertEqual(srv.calls[0][4].get("x-goog-api-key"), "k")
        self._check(programs, pending)

    def test_llm_failure_goes_to_pending(self):
        srv, programs, pending = self._run("openai", lambda *a: (500, "boom", "text/plain"))
        self.assertEqual(len(pending), 3)           # LLM 실패 -> 1차 실패 3건 모두 검수 큐
        self.assertEqual(programs[0]["programs"][0]["work_slug"], None)


# ----------------------------------------------------------------- 3. KOPIS 수집
LIST_XML = """<?xml version="1.0" encoding="UTF-8"?><dbs>
<db><mt20id>PF100001</mt20id><prfnm>테스트 심포니 브람스</prfnm><prfpdfrom>2026.12.12</prfpdfrom><prfpdto>2026.12.12</prfpdto><fcltynm>예술의전당 (콘서트홀)</fcltynm><poster>http://x/p1.jpg</poster><genrenm>서양음악(클래식)</genrenm></db>
<db><mt20id>PF100002</mt20id><prfnm>롯데 신년음악회</prfnm><prfpdfrom>2026.12.20</prfpdfrom><prfpdto>2026.12.21</prfpdto><fcltynm>롯데콘서트홀 (롯데콘서트홀)</fcltynm><poster>http://x/p2.jpg</poster><genrenm>서양음악(클래식)</genrenm></db>
<db><mt20id>PF100003</mt20id><prfnm>다른 홀 공연</prfnm><prfpdfrom>2026.12.22</prfpdfrom><prfpdto>2026.12.22</prfpdto><fcltynm>예술의전당 (리사이틀홀)</fcltynm><poster></poster><genrenm>서양음악(클래식)</genrenm></db>
</dbs>"""
DETAIL = {
    "PF100001": """<?xml version="1.0"?><dbs><db><mt20id>PF100001</mt20id><prfnm>테스트 심포니 브람스</prfnm>
<prfpdfrom>2026.12.12</prfpdfrom><prfpdto>2026.12.12</prfpdto><fcltynm>예술의전당 (콘서트홀)</fcltynm>
<prfcast>홍길동(지휘), 김피아노 외</prfcast><prfcrew>지휘: 박지휘</prfcrew><pcseguidance>R석 100,000원, S석 70,000원</pcseguidance>
<poster>http://x/p1.jpg</poster><sty>프로그램&lt;br&gt;브람스: 교향곡 4번 마단조 Op.98</sty><dtguidance>토요일(19:30)</dtguidance>
<styurls><styurl>http://x/s1.jpg</styurl></styurls>
<relates><relate><relatenm>인터파크</relatenm><relateurl>http://ticket/1</relateurl></relate></relates></db></dbs>""",
    "PF100002": """<?xml version="1.0"?><dbs><db><mt20id>PF100002</mt20id><prfnm>롯데 신년음악회</prfnm>
<prfpdfrom>2026.12.20</prfpdfrom><prfpdto>2026.12.21</prfpdto><fcltynm>롯데콘서트홀 (롯데콘서트홀)</fcltynm>
<prfcast></prfcast><pcseguidance></pcseguidance><sty></sty><dtguidance>일요일(17:00)</dtguidance><relates/></db></dbs>""",
}


class KopisTests(unittest.TestCase):
    def test_fetch_and_parse(self):
        def h(method, path, q, body, headers):
            if path.endswith("/pblprfr"):
                self.assertEqual(q["shcate"], "CCCA")
                self.assertEqual(q["service"], "KEY")
                return 200, LIST_XML, "application/xml"
            pid = path.rsplit("/", 1)[1]
            return 200, DETAIL[pid], "application/xml"
        srv = FakeServer(h)
        self.addCleanup(srv.close)
        out = Path(tempfile.mkdtemp()) / "k.json"
        with EnvPatch(KOPIS_API_KEY="KEY", KOPIS_BASE_URL=srv.url + "/openApi/restful"):
            fetch_kopis.main(["--from", "2026-12-01", "--to", "2027-02-28", "--out", str(out), "--sleep", "0"])
        data = json.loads(out.read_text(encoding="utf-8"))
        # 기본 범위는 metro(서울·경기·인천): 예전처럼 콘서트홀 2곳만 걸러내지 않고 지역 안의 모든 클래식 공연 수집
        self.assertEqual([c["kopis_id"] for c in data], ["PF100001", "PF100002", "PF100003"])
        a, b, rec = data
        self.assertEqual(a["venue"], "예술의전당 콘서트홀")
        self.assertEqual(b["venue"], "롯데콘서트홀")
        self.assertEqual(rec["venue"], "예술의전당 리사이틀홀")
        self.assertTrue(a["is_major_hall"] and b["is_major_hall"] and rec["is_major_hall"])
        self.assertIsNone(a["region"])                    # 테스트 XML 에는 area 가 없음
        self.assertEqual(a["concert_date"], "2026-12-12T19:30:00+09:00")
        self.assertEqual(b["concert_date"], "2026-12-20T17:00:00+09:00")
        self.assertEqual(b["run_end_date"], "2026-12-21")
        self.assertIsNone(a["run_end_date"])
        self.assertEqual(a["raw_program_text"], "프로그램\n브람스: 교향곡 4번 마단조 Op.98")
        self.assertEqual(a["booking_links"], [{"provider": "NOL 티켓", "url": "http://ticket/1"}])
        self.assertEqual(a["styurls"], ["http://x/s1.jpg"])
        self.assertEqual({p["name"]: p["role"] for p in a["performers"]},
                         {"박지휘": "지휘", "홍길동": "지휘", "김피아노": None})
        self.assertEqual(a["price_info"], "R석 100,000원, S석 70,000원")
        # 조회 기간은 31일 이내로 분할 (12/01~2/28 = 90일 -> 최소 3번)
        list_calls = [c for c in srv.calls if c[1].endswith("/pblprfr")]
        self.assertGreaterEqual(len(list_calls), 9)                       # 3개월 x 서울·경기·인천
        self.assertEqual({c[2].get("signgucode") for c in list_calls}, {"11", "41", "28"})
        from datetime import datetime
        for c in list_calls:
            d = (datetime.strptime(c[2]["eddate"], "%Y%m%d") - datetime.strptime(c[2]["stdate"], "%Y%m%d")).days
            self.assertLessEqual(d, 30)

    def test_api_error_response(self):
        err = '<?xml version="1.0"?><dbs><db><returncode>01</returncode><errmsg>인증키 오류</errmsg></db></dbs>'
        srv = FakeServer(lambda *a: (200, err, "application/xml"))
        self.addCleanup(srv.close)
        with self.assertRaises(fetch_kopis.KopisError):
            fetch_kopis.kopis_get(srv.url, "pblprfr", {"service": "bad"})

    def test_kopis_to_normalizer_flow(self):
        """KOPIS 수집 결과(sty) -> 정규화 -> 브람스 4번 매핑"""
        c = fetch_kopis.build_concert(
            {"mt20id": "PF1", "prfnm": "t", "prfpdfrom": "2026.12.12", "prfpdto": "2026.12.12"},
            {"sty": "<p>프로그램</p><p>브람스: 교향곡 4번 마단조 Op.98</p>", "dtguidance": "토요일(19:30)"}, "롯데콘서트홀")
        m = norm.Matcher(MASTER)
        items = norm.extract_program_items(c["raw_program_text"], m)
        self.assertEqual(m.match(items[0]).slug, "brahms-symphony-4")


# ----------------------------------------------------------------- 4. CSV 검증 / Upsert
class CsvTests(unittest.TestCase):
    def test_real_csv_is_valid(self):
        records, errors, warnings, n = imp.load_and_validate(ROOT / "data" / "master_works_150.csv",
                                                              ROOT / "data" / "master_works_150.json")
        self.assertEqual((n, len(records), errors), (150, 150, []))
        self.assertEqual(warnings, [])
        # 하이라이트는 곡마다 채워지는 중: 영상이 없으면 구간도 없고, 있으면 구간이 올바른지만 본다
        for r in records:
            if r["youtube_video_id"] is None:
                self.assertIsNone(r["highlight_start_sec"], r["slug"])
            elif r["highlight_start_sec"] is not None and r["highlight_end_sec"] is not None:
                self.assertLess(r["highlight_start_sec"], r["highlight_end_sec"], r["slug"])
        by = {r["slug"]: r for r in records}
        self.assertIsNone(by["brahms-symphony-4"]["instrument"])
        self.assertEqual(by["brahms-double-concerto"]["instrument"], "VIOLIN_CELLO")
        # JSON 과 필드별 동일
        for w in MASTER:
            r = by[w["slug"]]
            for k in imp.DB_COLUMNS:
                self.assertEqual(r[k], w[k], (w["slug"], k))

    def _write_csv(self, edits):
        src = list(csv.DictReader(open(ROOT / "data" / "master_works_150.csv", encoding="utf-8-sig", newline="")))
        fields = list(src[0].keys())
        for slug, kv in edits.items():
            next(r for r in src if r["slug"] == slug).update(kv)
        p = Path(tempfile.mkdtemp()) / "t.csv"
        with open(p, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=fields)
            w.writeheader()
            w.writerows(src)
        return p

    def test_valid_inputs_are_normalized(self):
        p = self._write_csv({
            "brahms-symphony-4": {"youtube_video_id": "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5s",
                                  "highlight_start_sec": "1:23", "highlight_end_sec": "100.0"},
            "mozart-symphony-40": {"youtube_video_id": "https://youtu.be/abcDEFghi_-", "highlight_start_sec": "0",
                                   "highlight_end_sec": "45"},
        })
        records, errors, warnings, _ = imp.load_and_validate(p)
        self.assertEqual(errors, [])
        by = {r["slug"]: r for r in records}
        self.assertEqual((by["brahms-symphony-4"]["youtube_video_id"], by["brahms-symphony-4"]["highlight_start_sec"],
                          by["brahms-symphony-4"]["highlight_end_sec"]), ("dQw4w9WgXcQ", 83, 100))
        self.assertEqual(by["mozart-symphony-40"]["youtube_video_id"], "abcDEFghi_-")
        self.assertEqual(by["mozart-symphony-40"]["highlight_start_sec"], 0)

    def test_invalid_inputs_are_rejected(self):
        p = self._write_csv({
            "beethoven-symphony-1": {"youtube_video_id": "dQw4w9WgXcQ", "highlight_start_sec": "100", "highlight_end_sec": "50"},
            "beethoven-symphony-2": {"youtube_video_id": "dQw4w9WgXcQ", "highlight_start_sec": "10", "highlight_end_sec": "10"},
            "beethoven-symphony-3": {"youtube_video_id": "dQw4w9WgXcQ", "highlight_start_sec": "10", "highlight_end_sec": ""},
            "beethoven-symphony-4": {"youtube_video_id": "", "highlight_start_sec": "10", "highlight_end_sec": "20"},
            "beethoven-symphony-5": {"youtube_video_id": "short", "highlight_start_sec": "", "highlight_end_sec": ""},
            "beethoven-symphony-6": {"youtube_video_id": "dQw4w9WgXcQ", "highlight_start_sec": "abc", "highlight_end_sec": "20"},
            "beethoven-symphony-7": {"youtube_video_id": "dQw4w9WgXcQ", "highlight_start_sec": "-5", "highlight_end_sec": "20"},
            "beethoven-symphony-8": {"category": "CONCERTO", "instrument": ""},
            "beethoven-symphony-9": {"instrument": "PIANO"},
        })
        records, errors, warnings, _ = imp.load_and_validate(p)
        bad = {e[1] for e in errors}
        self.assertEqual(bad, {f"beethoven-symphony-{i}" for i in range(1, 10)})
        self.assertEqual(len(records), 141)

    def test_main_aborts_on_errors_and_upserts_when_clean(self):
        bad = self._write_csv({"beethoven-symphony-1": {"highlight_start_sec": "5", "highlight_end_sec": "1",
                                                          "youtube_video_id": "dQw4w9WgXcQ"}})
        with EnvPatch(SUPABASE_URL="http://x", SUPABASE_SERVICE_ROLE_KEY="k"), self.assertRaises(SystemExit):
            imp.main(["--csv", str(bad)])
        good = self._write_csv({"brahms-symphony-4": {"youtube_video_id": "dQw4w9WgXcQ",
                                                      "highlight_start_sec": "10", "highlight_end_sec": "40"},
                                "mozart-symphony-40": {"youtube_video_id": "", "highlight_start_sec": "",
                                                       "highlight_end_sec": ""}})
        srv = FakeServer(lambda *a: (201, "", "application/json"))
        self.addCleanup(srv.close)
        with EnvPatch(SUPABASE_URL=srv.url, SUPABASE_SERVICE_ROLE_KEY="svc"):
            imp.main(["--csv", str(good), "--batch-size", "60"])
        self.assertEqual(len(srv.calls), 3)                              # 150 / 60 -> 3 배치
        method, path, q, body, headers = srv.calls[0]
        self.assertEqual((method, path, q["on_conflict"]), ("POST", "/rest/v1/master_works", "slug"))
        self.assertIn("merge-duplicates", headers["Prefer"])
        self.assertEqual(headers["apikey"], "svc")
        rows = [r for c in srv.calls for r in json.loads(c[3])]
        self.assertEqual(len(rows), 150)
        b4 = next(r for r in rows if r["slug"] == "brahms-symphony-4")
        self.assertEqual((b4["youtube_video_id"], b4["highlight_start_sec"], b4["highlight_end_sec"]),
                         ("dQw4w9WgXcQ", 10, 40))
        other = next(r for r in rows if r["slug"] == "mozart-symphony-40")
        self.assertIsNone(other["youtube_video_id"])                    # 빈 칸 -> null
        self.assertEqual(set(rows[0].keys()), set(imp.DB_COLUMNS))


# ----------------------------------------------------------------- 5. Supabase 적재
class UploadTests(unittest.TestCase):
    def test_upload_flow(self):
        state = {"concert_ids": {}}

        def h(method, path, q, body, headers):
            if method == "GET" and path.endswith("/master_works"):
                return 200, [{"id": f"wid-{w['slug']}", "slug": w["slug"]} for w in MASTER], "application/json"
            if method == "POST" and path.endswith("/concerts"):
                rows = json.loads(body)
                out = []
                for r in rows:
                    cid = state["concert_ids"].setdefault(r["kopis_id"], f"cid-{len(state['concert_ids']) + 1}")
                    out.append({"id": cid, "kopis_id": r["kopis_id"]})
                return 201, out, "application/json"
            if method == "GET" and path.endswith("/concert_programs"):
                return 200, [{"concert_id": "cid-1", "order_index": 2}], "application/json"   # 수동 보정된 행
            return 201, "", "application/json"

        srv = FakeServer(h)
        self.addCleanup(srv.close)
        tmp = Path(tempfile.mkdtemp())
        concerts = [{**{k: c.get(k) for k in upl.CONCERT_COLUMNS}} for c in MOCK[:2]]
        (tmp / "c.json").write_text(json.dumps(concerts, ensure_ascii=False), encoding="utf-8")
        programs = [{"kopis_id": c["kopis_id"], "title": c["title"], "programs": [
            {"order_index": p["order_index"], "raw_title": p["raw_title"], "work_slug": p["work_slug"],
             "match_confidence": p["match_confidence"], "match_method": p["match_method"]} for p in c["programs"]]}
            for c in MOCK[:2]]
        programs[1]["programs"][0]["work_slug"] = "slug-not-in-master"
        (tmp / "p.json").write_text(json.dumps(programs, ensure_ascii=False), encoding="utf-8")
        (tmp / "pend.json").write_text(json.dumps([
            {"kopis_id": "MOCK-0002", "order_index": 9, "raw_title": "미지의 곡", "suggested_composer": None, "status": "PENDING"},
            {"kopis_id": "NOPE", "order_index": 1, "raw_title": "x", "suggested_composer": None, "status": "PENDING"}]),
            encoding="utf-8")
        with EnvPatch(SUPABASE_URL=srv.url, SUPABASE_SERVICE_ROLE_KEY="svc"):
            upl.main(["--concerts", str(tmp / "c.json"), "--programs", str(tmp / "p.json"), "--pending", str(tmp / "pend.json")])

        posts = [c for c in srv.calls if c[0] == "POST"]
        up_concerts = next(c for c in posts if c[1].endswith("/concerts"))
        self.assertEqual(up_concerts[2]["on_conflict"], "kopis_id")
        prog_post = [json.loads(c[3]) for c in posts if c[1].endswith("/concert_programs")]
        rows = [r for batch in prog_post for r in batch]
        self.assertEqual(len(rows), sum(len(c["programs"]) for c in MOCK[:2]) - 1)   # cid-1 의 order_index 2 는 수동 보정이라 제외
        self.assertFalse(any(r["concert_id"] == "cid-1" and r["order_index"] == 2 for r in rows))
        egmont = next(r for r in rows if r["raw_title"].startswith("베토벤: 에그몬트"))
        self.assertEqual(egmont["work_id"], "wid-beethoven-egmont-overture")
        unknown = next(r for r in rows if r["concert_id"] == "cid-2" and r["order_index"] == 1)
        self.assertIsNone(unknown["work_id"])
        self.assertIsNone(unknown["match_method"])
        self.assertTrue(any(c[0] == "DELETE" and c[2].get("order_index", "").startswith("gt.") for c in srv.calls))
        pend_post = next(c for c in posts if c[1].endswith("/pending_works"))
        self.assertIn("ignore-duplicates", pend_post[4]["Prefer"])
        pend_rows = json.loads(pend_post[3])
        self.assertEqual([(r["concert_id"], r["raw_title"]) for r in pend_rows], [("cid-2", "미지의 곡")])


# ----------------------------------------------------------------- 3b. 수집 범위 / 지역 / 예매처 / 상세 이미지
def _list_item(pid, name, fclty, area):
    return (f"<db><mt20id>{pid}</mt20id><prfnm>{name}</prfnm><prfpdfrom>2026.12.12</prfpdfrom><prfpdto>2026.12.12</prfpdto>"
            f"<fcltynm>{fclty}</fcltynm><poster></poster><area>{area}</area><genrenm>서양음악(클래식)</genrenm></db>")


SCOPE_ITEMS = [
    ("PF-SAC", "예술의전당 공연", "예술의전당 (콘서트홀)", "서울특별시"),
    ("PF-SEJ", "세종 공연", "세종문화회관 (대극장)", "서울특별시"),
    ("PF-BUC", "부천 공연", "부천아트센터 (부천아트센터)", "경기도"),
    ("PF-GYE", "경기 작은 공연", "OO문화예술회관 (소극장)", "경기도"),
    ("PF-TYG", "통영 공연", "통영국제음악당 (콘서트홀)", "경상남도"),
    ("PF-BSN", "부산 공연", "부산시민회관 (대극장)", "부산광역시"),
]
SCOPE_LIST_XML = "<?xml version='1.0' encoding='UTF-8'?><dbs>" + "".join(_list_item(*t) for t in SCOPE_ITEMS) + "</dbs>"
SCOPE_RELATES = ("<relates>"
                 "<relate><relatenm>인터파크</relatenm><relateurl>https://tickets.interpark.com/goods/1</relateurl></relate>"
                 "<relate><relatenm>예스24</relatenm><relateurl>http://ticket.yes24.com/Perf/1?a=1&amp;b=2</relateurl></relate>"
                 "<relate><relatenm>티켓링크</relatenm><relateurl>https://www.ticketlink.co.kr/product/1</relateurl></relate>"
                 "<relate><relatenm>예술의전당</relatenm><relateurl>https://www.sacticket.co.kr/x</relateurl></relate>"
                 "<relate><relatenm>NOL 티켓</relatenm><relateurl>https://tickets.interpark.com/goods/1/</relateurl></relate>"   # 중복 URL
                 "<relate><relatenm>이상한곳</relatenm><relateurl>javascript:alert(1)</relateurl></relate>"                       # http 아님
                 "</relates>")


def _scope_detail(pid):
    t = next(x for x in SCOPE_ITEMS if x[0] == pid)
    extra = SCOPE_RELATES if pid == "PF-SAC" else "<relates/>"
    imgs = "<styurls>" + "".join(f"<styurl>http://img/{i}.jpg</styurl>" for i in range(1, 6)) + "</styurls>"
    return (f"<?xml version='1.0'?><dbs><db><mt20id>{pid}</mt20id><prfnm>{t[1]}</prfnm><prfpdfrom>2026.12.12</prfpdfrom>"
            f"<prfpdto>2026.12.12</prfpdto><fcltynm>{t[2]}</fcltynm><area>{t[3]}</area><sty></sty>"
            f"<dtguidance>토요일(19:30)</dtguidance>{imgs}{extra}</db></dbs>")


class KopisScopeTests(unittest.TestCase):
    def _run(self, *args, **env):
        def h(method, path, q, body, headers):
            if path.endswith("/pblprfr"):
                return 200, SCOPE_LIST_XML, "application/xml"
            return 200, _scope_detail(path.rsplit("/", 1)[1]), "application/xml"
        srv = FakeServer(h)
        self.addCleanup(srv.close)
        out = Path(tempfile.mkdtemp()) / "k.json"
        with EnvPatch(KOPIS_API_KEY="KEY", KOPIS_BASE_URL=srv.url + "/openApi/restful", **env):
            fetch_kopis.main(["--from", "2026-12-01", "--to", "2026-12-20", "--out", str(out), "--sleep", "0", *args])
        data = json.loads(out.read_text(encoding="utf-8"))
        list_calls = [c for c in srv.calls if c[1].endswith("/pblprfr")]
        return data, list_calls

    def test_default_scope_is_metro(self):
        data, calls = self._run()
        self.assertEqual([c["kopis_id"] for c in data], ["PF-SAC", "PF-SEJ", "PF-BUC", "PF-GYE"])   # 통영·부산 제외
        self.assertEqual({c[2].get("signgucode") for c in calls}, {"11", "41", "28"})
        by = {c["kopis_id"]: c for c in data}
        self.assertEqual({k: (v["region"], v["is_major_hall"]) for k, v in by.items()},
                         {"PF-SAC": ("서울", True), "PF-SEJ": ("서울", True), "PF-BUC": ("경기", True), "PF-GYE": ("경기", False)})
        self.assertEqual(by["PF-SEJ"]["venue"], "세종문화회관 대극장")
        self.assertEqual(by["PF-GYE"]["venue"], "OO문화예술회관 소극장")

    def test_major_scope_is_national_but_only_major_halls(self):
        data, calls = self._run("--scope", "major")
        self.assertEqual([c["kopis_id"] for c in data], ["PF-SAC", "PF-SEJ", "PF-BUC", "PF-TYG"])   # 통영(경남) 포함, 일반 홀 제외
        self.assertTrue(all(c["is_major_hall"] for c in data))
        self.assertTrue(all("signgucode" not in c[2] for c in calls))                              # 전국 조회 후 공연장으로 필터
        self.assertEqual({c["kopis_id"]: c["region"] for c in data}["PF-TYG"], "경남")

    def test_all_scope_and_env_scope(self):
        data, calls = self._run("--scope", "all")
        self.assertEqual(len(data), 6)
        self.assertEqual({c["kopis_id"]: c["region"] for c in data}["PF-BSN"], "부산")
        self.assertTrue(all("signgucode" not in c[2] for c in calls))
        data2, _ = self._run(KOPIS_SCOPE="major")                      # CLI 가 없으면 환경변수
        self.assertEqual(len(data2), 4)
        data3, _ = self._run("--scope", "all", KOPIS_SCOPE="major")   # CLI 가 환경변수보다 우선
        self.assertEqual(len(data3), 6)

    def test_invalid_scope_env_exits(self):
        with EnvPatch(KOPIS_SCOPE="everything", KOPIS_API_KEY="KEY"):
            with self.assertRaises(SystemExit):
                fetch_kopis.main(["--out", str(Path(tempfile.mkdtemp()) / "x.json")])

    def test_signgucode_env_overrides_region_selection(self):
        _, calls = self._run(KOPIS_SIGNGUCODE="11")
        self.assertEqual({c[2].get("signgucode") for c in calls}, {"11"})

    def test_relates_are_normalized_to_booking_links(self):
        data, _ = self._run()
        sac = next(c for c in data if c["kopis_id"] == "PF-SAC")
        self.assertEqual(sac["booking_links"], [
            {"provider": "NOL 티켓", "url": "https://tickets.interpark.com/goods/1"},      # 같은 URL(끝 슬래시만 다름)은 하나로
            {"provider": "예스24", "url": "http://ticket.yes24.com/Perf/1?a=1&b=2"},        # &amp; 복원
            {"provider": "티켓링크", "url": "https://www.ticketlink.co.kr/product/1"},
            {"provider": "예술의전당", "url": "https://www.sacticket.co.kr/x"}])            # javascript: 링크는 버림
        self.assertEqual(next(c for c in data if c["kopis_id"] == "PF-SEJ")["booking_links"], [])

    def test_styurls_limited_to_three(self):
        data, _ = self._run()
        self.assertEqual(data[0]["styurls"], ["http://img/1.jpg", "http://img/2.jpg", "http://img/3.jpg"])

    def test_helpers(self):
        self.assertEqual([fetch_kopis.normalize_region(x) for x in ("서울특별시", "경기도", "서울", "충청북도", "제주특별자치도", "", None)],
                         ["서울", "경기", "서울", "충북", "제주", None, None])
        self.assertEqual(fetch_kopis.venue_name("롯데콘서트홀 (롯데콘서트홀)"), "롯데콘서트홀")
        self.assertEqual(fetch_kopis.venue_name("예술의전당 (콘서트홀)"), "예술의전당 콘서트홀")
        self.assertTrue(fetch_kopis.is_major_hall("대구콘서트하우스 (그랜드홀)"))
        self.assertFalse(fetch_kopis.is_major_hall("OO문화예술회관"))
        with EnvPatch(KOPIS_MAJOR_HALLS="OO문화예술회관, 다른홀"):
            self.assertTrue(fetch_kopis.is_major_hall("OO문화예술회관"))      # 환경변수로 주요 콘서트홀 추가
        self.assertEqual(fetch_kopis.normalize_booking_links([{"name": "", "url": "https://x.example.com/a"}]),
                         [{"provider": "x.example.com", "url": "https://x.example.com/a"}])


# ----------------------------------------------------------------- 3c. Vision 폴백 (상세 이미지 -> 곡목)
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def _vision_concerts(tmp):
    cs = [
        {"kopis_id": "V-1", "title": "이미지 곡목 공연", "raw_program_text": "", "styurls": [f"IMG/a{i}.png" for i in range(1, 5)]},
        {"kopis_id": "V-2", "title": "텍스트 곡목 공연", "raw_program_text": "브람스: 교향곡 4번 마단조 Op.98", "styurls": ["IMG/b1.png"]},
        {"kopis_id": "V-3", "title": "이미지도 없는 공연", "raw_program_text": "", "styurls": []},
    ]
    return cs


class VisionTests(unittest.TestCase):
    ANSWER = {"items": [{"composer": "브람스", "title": "교향곡 4번 마단조 Op.98"},
                        {"composer": "Xyz", "title": "정체불명 곡"},
                        {"composer": None, "title": ""}]}

    def _setup(self, concerts=None, vision_handler=None, with_db=None):
        """가짜 서버 하나가 이미지 / OpenAI / Gemini / Supabase 를 모두 흉내낸다."""
        def h(method, path, q, body, headers):
            if path.startswith("/img/"):
                return 200, PNG, "image/png"
            if path == "/notimg/x":
                return 200, "<html>no</html>", "text/html"
            if path.endswith("/chat/completions") or path.endswith(":generateContent"):
                if vision_handler:
                    return vision_handler(method, path, q, body, headers)
                if path.endswith("/chat/completions"):
                    return 200, {"choices": [{"message": {"content": json.dumps(self.ANSWER)}}]}, "application/json"
                return 200, {"candidates": [{"content": {"parts": [{"text": json.dumps(self.ANSWER)}]}}]}, "application/json"
            if path.endswith("/rest/v1/concerts"):
                return 200, with_db or [], "application/json"
            return 404, "", "text/plain"
        srv = FakeServer(h)
        self.addCleanup(srv.close)
        self.tmp = Path(tempfile.mkdtemp())
        cs = concerts or _vision_concerts(self.tmp)
        for c in cs:
            c["styurls"] = [u.replace("IMG", srv.url + "/img") for u in c["styurls"]]
        self.inp = self.tmp / "in.json"
        self.inp.write_text(json.dumps(cs, ensure_ascii=False), encoding="utf-8")
        return srv

    def _norm(self, srv, *args, **env):
        base = {"OPENAI_API_KEY": "k", "GEMINI_API_KEY": "k", "LLM_PROVIDER": "openai",
                "OPENAI_BASE_URL": srv.url + "/v1", "GEMINI_BASE_URL": srv.url + "/v1beta",
                "SUPABASE_URL": "", "SUPABASE_SERVICE_ROLE_KEY": "", "ENABLE_VISION_OCR": ""}
        base.update(env)
        outp, outpend = self.tmp / "p.json", self.tmp / "pend.json"
        with EnvPatch(**base):
            norm.main(["--input", str(self.inp), "--out-programs", str(outp), "--out-pending", str(outpend),
                       "--manual", str(self.tmp / "none.json"), "--no-llm", "--vision-cache", str(self.tmp / "vc.json"), *args])
        return json.loads(outp.read_text(encoding="utf-8")), json.loads(outpend.read_text(encoding="utf-8"))

    @staticmethod
    def _api_calls(srv):
        return [c for c in srv.calls if c[0] == "POST"]

    def test_disabled_by_default(self):
        srv = self._setup()
        programs, pending = self._norm(srv)
        self.assertEqual(self._api_calls(srv), [])
        self.assertEqual([len(r["programs"]) for r in programs], [0, 1, 0])
        self.assertFalse([c for c in srv.calls if c[1].startswith("/img/")])         # 이미지 다운로드도 하지 않음

    def test_openai_vision_only_for_concerts_without_text_programs(self):
        def vh(method, path, q, body, headers):
            req = json.loads(body)
            self.assertEqual(req["model"], "gpt-4o-mini")
            parts = req["messages"][1]["content"]
            imgs = [p for p in parts if p["type"] == "image_url"]
            self.assertEqual(len(imgs), 3)                                               # 4장 중 최대 3장
            self.assertTrue(imgs[0]["image_url"]["url"].startswith("data:image/png;base64,"))
            return 200, {"choices": [{"message": {"content": json.dumps(self.ANSWER)}}]}, "application/json"
        srv = self._setup(vision_handler=vh)
        programs, pending = self._norm(srv, "--enable-vision")
        self.assertEqual(len(self._api_calls(srv)), 1)                                   # V-2(텍스트 있음)·V-3(이미지 없음)은 호출 안 함
        v1 = programs[0]["programs"]
        self.assertEqual([p["raw_title"] for p in v1], ["브람스: 교향곡 4번 마단조 Op.98", "Xyz: 정체불명 곡"])
        self.assertEqual(v1[0]["work_slug"], "brahms-symphony-4")                          # 기존과 같은 1차 규칙 매핑
        self.assertEqual(v1[0]["match_method"], "exact")
        self.assertEqual({p["extracted_by"] for p in v1}, {"vision"})
        self.assertEqual(programs[1]["programs"][0]["extracted_by"], "text")
        self.assertEqual([(p["kopis_id"], p["raw_title"]) for p in pending], [("V-1", "Xyz: 정체불명 곡")])   # 미매핑 -> pending_works
        self.assertEqual(sum(1 for c in srv.calls if c[1].startswith("/img/a")), 3)      # 이미지도 3장만 내려받음

    def test_cache_prevents_repeated_calls(self):
        srv = self._setup()
        self._norm(srv, "--enable-vision")
        self.assertEqual(len(self._api_calls(srv)), 1)
        cache = json.loads((self.tmp / "vc.json").read_text(encoding="utf-8"))
        self.assertEqual(list(cache["entries"]), ["V-1"])
        programs, _ = self._norm(srv, "--enable-vision")                                 # 두 번째 실행: 캐시만 사용
        self.assertEqual(len(self._api_calls(srv)), 1)
        self.assertEqual(len(programs[0]["programs"]), 2)
        self._norm(srv, "--enable-vision", "--vision-refresh")                           # 강제 새로고침만 다시 호출
        self.assertEqual(len(self._api_calls(srv)), 2)

    def test_env_flag_enables_vision(self):
        srv = self._setup()
        self._norm(srv, ENABLE_VISION_OCR="true")
        self.assertEqual(len(self._api_calls(srv)), 1)

    def test_gemini_vision(self):
        def vh(method, path, q, body, headers):
            self.assertEqual(path, "/v1beta/models/gemini-3.1-flash-lite:generateContent")
            self.assertEqual(headers.get("x-goog-api-key"), "k")
            parts = json.loads(body)["contents"][0]["parts"]
            self.assertEqual(len([p for p in parts if "inline_data" in p]), 2)           # --vision-max-images 2
            return 200, {"candidates": [{"content": {"parts": [{"text": "```json\n" + json.dumps(self.ANSWER) + "\n```"}]}}]}, "application/json"
        srv = self._setup(vision_handler=vh)
        programs, _ = self._norm(srv, "--enable-vision", "--vision-provider", "gemini", "--vision-max-images", "2")
        self.assertEqual(programs[0]["programs"][0]["work_slug"], "brahms-symphony-4")

    def test_max_concerts_cap(self):
        cs = [{"kopis_id": f"V-{i}", "title": "t", "raw_program_text": "", "styurls": [f"IMG/{i}.png"]} for i in range(1, 4)]
        srv = self._setup(concerts=cs)
        programs, _ = self._norm(srv, "--enable-vision", "--vision-max-concerts", "2")
        self.assertEqual(len(self._api_calls(srv)), 2)
        self.assertEqual([len(r["programs"]) for r in programs], [2, 2, 0])              # 상한을 넘은 공연은 다음 실행으로

    def test_skips_concerts_already_in_db(self):
        cs = [{"kopis_id": "V-1", "title": "a", "raw_program_text": "", "styurls": ["IMG/1.png"]},
              {"kopis_id": "V-9", "title": "b", "raw_program_text": "", "styurls": ["IMG/9.png"]}]
        srv = self._setup(concerts=cs, with_db=[{"kopis_id": "V-9", "concert_programs": [{"order_index": 1}]}])
        programs, _ = self._norm(srv, "--enable-vision", SUPABASE_URL=srv.url, SUPABASE_SERVICE_ROLE_KEY="svc")
        self.assertEqual(len(self._api_calls(srv)), 1)                                   # V-9 는 DB 에 이미 곡목이 있어 호출 안 함
        self.assertEqual([len(r["programs"]) for r in programs], [2, 0])
        db_calls = [c for c in srv.calls if c[1].endswith("/rest/v1/concerts")]
        self.assertEqual(len(db_calls), 1)
        self.assertIn("V-9", db_calls[0][2]["kopis_id"])

    def test_failures_are_not_cached_and_do_not_crash(self):
        srv = self._setup(vision_handler=lambda *a: (500, "boom", "text/plain"))
        programs, pending = self._norm(srv, "--enable-vision")
        self.assertEqual([len(r["programs"]) for r in programs], [0, 1, 0])
        self.assertFalse((self.tmp / "vc.json").exists())                                # 실패는 캐시하지 않아 다음 실행에서 재시도

    def test_non_image_urls_are_skipped(self):
        cs = [{"kopis_id": "V-1", "title": "a", "raw_program_text": "", "styurls": ["IMG/../notimg/x"]}]
        srv = self._setup(concerts=cs)
        cs_path = json.loads(self.inp.read_text(encoding="utf-8"))
        cs_path[0]["styurls"] = [srv.url + "/notimg/x"]
        self.inp.write_text(json.dumps(cs_path), encoding="utf-8")
        programs, _ = self._norm(srv, "--enable-vision")
        self.assertEqual(self._api_calls(srv), [])                                       # 이미지가 아니면 모델을 호출하지 않음
        self.assertEqual(len(programs[0]["programs"]), 0)

    def test_missing_key_disables_vision_gracefully(self):
        srv = self._setup()
        programs, _ = self._norm(srv, "--enable-vision", OPENAI_API_KEY="")
        self.assertEqual(self._api_calls(srv), [])
        self.assertEqual(len(programs), 3)

    def test_upload_keeps_existing_programs_when_none_extracted(self):
        """곡목을 못 얻은 공연(이미지만 있는 공연 등)은 DB 의 기존 곡목을 지우지 않는다."""
        def h(method, path, q, body, headers):
            if method == "GET" and path.endswith("/master_works"):
                return 200, [{"id": "w1", "slug": "brahms-symphony-4"}], "application/json"
            if method == "POST" and path.endswith("/concerts"):
                return 201, [{"id": "cid-1", "kopis_id": "V-9"}], "application/json"
            if method == "GET":
                return 200, [], "application/json"
            return 201, "", "application/json"
        srv = FakeServer(h)
        self.addCleanup(srv.close)
        tmp = Path(tempfile.mkdtemp())
        (tmp / "c.json").write_text(json.dumps([{"kopis_id": "V-9", "title": "t", "venue": "v", "region": "부산",
                                                  "is_major_hall": False, "concert_date": "2026-12-12T19:30:00+09:00"}]), encoding="utf-8")
        (tmp / "p.json").write_text(json.dumps([{"kopis_id": "V-9", "title": "t", "programs": []}]), encoding="utf-8")
        (tmp / "pend.json").write_text("[]", encoding="utf-8")
        with EnvPatch(SUPABASE_URL=srv.url, SUPABASE_SERVICE_ROLE_KEY="svc"):
            upl.main(["--concerts", str(tmp / "c.json"), "--programs", str(tmp / "p.json"), "--pending", str(tmp / "pend.json")])
        self.assertFalse([c for c in srv.calls if c[0] == "DELETE"])
        row = json.loads(next(c for c in srv.calls if c[0] == "POST" and c[1].endswith("/concerts"))[3])[0]
        self.assertEqual((row["region"], row["is_major_hall"]), ("부산", False))
        self.assertEqual(set(row), set(upl.CONCERT_COLUMNS))


# ----------------------------------------------------------------- 6. 정합성
class IntegrityTests(unittest.TestCase):
    def test_mock_shape(self):
        self.assertEqual(len(MOCK), 12)
        slugs = {w["slug"] for w in MASTER}
        self.assertEqual({c["venue"] for c in MOCK}, {"예술의전당 콘서트홀", "롯데콘서트홀"})
        self.assertEqual(len({c["kopis_id"] for c in MOCK}), 12)
        unmapped = 0
        for c in MOCK:
            mapped = [p for p in c["programs"] if p["work_slug"]]
            self.assertTrue(2 <= len(mapped) <= 3, c["kopis_id"])
            for p in c["programs"]:
                if p["work_slug"]:
                    self.assertIn(p["work_slug"], slugs)
                else:
                    unmapped += 1
                    self.assertIsNone(p["work_id"])
            self.assertEqual([p["order_index"] for p in c["programs"]], list(range(1, len(c["programs"]) + 1)))
        self.assertGreaterEqual(unmapped, 1)


# ----------------------------------------------------------------- 6. 분위기 태그 (mood_tags)
sys.path.insert(0, str(ROOT / "scripts"))
import build_master_works as bmw  # noqa: E402


class MoodTagTests(unittest.TestCase):
    def _csv(self, edits=None, drop_mood=False):
        src = list(csv.DictReader(open(ROOT / "data" / "master_works_150.csv", encoding="utf-8-sig", newline="")))
        fields = [f for f in src[0].keys() if not (drop_mood and f == "mood_tags")]
        for slug, kv in (edits or {}).items():
            next(r for r in src if r["slug"] == slug).update(kv)
        p = Path(tempfile.mkdtemp()) / "t.csv"
        with open(p, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
            w.writeheader()
            w.writerows(src)
        return p

    def test_import_rejects_bad_mood_tags(self):
        p = self._csv({
            "beethoven-symphony-1": {"mood_tags": ""},
            "beethoven-symphony-2": {"mood_tags": "웅장한 | 서정적·감동 | 차분·위로 | 경쾌·화려한"},
            "beethoven-symphony-3": {"mood_tags": "슬픈"},
            "beethoven-symphony-4": {"mood_tags": "웅장한 | 웅장한"},
            "beethoven-symphony-5": {"mood_tags": "웅장한|차분·위로"},          # 공백 없는 구분자는 허용
        })
        records, errors, _, _ = imp.load_and_validate(p)
        self.assertEqual({e[1] for e in errors}, {f"beethoven-symphony-{i}" for i in range(1, 5)})
        self.assertEqual(next(r for r in records if r["slug"] == "beethoven-symphony-5")["mood_tags"], ["웅장한", "차분·위로"])

    def test_legacy_csv_without_mood_column_does_not_touch_db_tags(self):
        p = self._csv(drop_mood=True)
        records, errors, warnings, _ = imp.load_and_validate(p)
        self.assertEqual((len(records), errors), (150, []))
        self.assertTrue(any("mood_tags" in w[2] for w in warnings))
        srv = FakeServer(lambda *a: (201, "", "application/json"))
        self.addCleanup(srv.close)
        with EnvPatch(SUPABASE_URL=srv.url, SUPABASE_SERVICE_ROLE_KEY="svc"):
            imp.main(["--csv", str(p), "--batch-size", "200"])
        rows = json.loads(srv.calls[0][3])
        self.assertNotIn("mood_tags", rows[0])                          # upsert 에서 제외 -> 기존 태그 보존

    def test_master_data_uses_every_standard_tag_and_stays_canonical(self):
        from common import MOOD_TAGS
        used = {t for w in MASTER for t in w["mood_tags"]}
        self.assertEqual(used, set(MOOD_TAGS))
        self.assertTrue(all(1 <= len(w["mood_tags"]) <= 3 for w in MASTER))
        # JSON/CSV 가 build_master_works 의 표준 출력과 바이트 단위로 같다
        self.assertEqual((ROOT / "data" / "master_works_150.json").read_text(encoding="utf-8"), bmw.to_json_text(MASTER))
        self.assertEqual((ROOT / "data" / "master_works_150.csv").read_bytes(), bmw.to_csv_bytes(MASTER))

    def test_build_merges_tags_without_touching_youtube_values(self):
        d = Path(tempfile.mkdtemp())
        works = json.loads(json.dumps(MASTER))
        for w in works:
            w.pop("mood_tags")
        works[0].update(youtube_video_id="dQw4w9WgXcQ", highlight_start_sec=10, highlight_end_sec=40)
        old_fields = bmw.FIELDS, bmw.CSV_COLUMNS                       # 구버전(태그 없는) 파일을 흉내
        bmw.FIELDS = [f for f in old_fields[0] if f != "mood_tags"]
        bmw.CSV_COLUMNS = [c for c in old_fields[1] if c != "mood_tags"]
        try:
            (d / "m.json").write_text(bmw.to_json_text(works), encoding="utf-8")
            (d / "m.csv").write_bytes(bmw.to_csv_bytes(works))
        finally:
            bmw.FIELDS, bmw.CSV_COLUMNS = old_fields
        rc = bmw.main(["--json", str(d / "m.json"), "--csv", str(d / "m.csv"), "--moods", str(ROOT / "data" / "mood_tags.json")])
        self.assertEqual(rc, 0)
        out = json.loads((d / "m.json").read_text(encoding="utf-8"))
        self.assertEqual(out[0]["youtube_video_id"], "dQw4w9WgXcQ")
        self.assertEqual((out[0]["highlight_start_sec"], out[0]["highlight_end_sec"]), (10, 40))
        self.assertEqual([w["mood_tags"] for w in out[1:]], [w["mood_tags"] for w in MASTER[1:]])
        self.assertIn(b"dQw4w9WgXcQ,10,40", (d / "m.csv").read_bytes())
        # 두 번째 실행은 아무것도 바꾸지 않는다 (멱등)
        before = (d / "m.json").read_bytes(), (d / "m.csv").read_bytes()
        self.assertEqual(bmw.main(["--json", str(d / "m.json"), "--csv", str(d / "m.csv"), "--moods", str(ROOT / "data" / "mood_tags.json")]), 0)
        self.assertEqual(before, ((d / "m.json").read_bytes(), (d / "m.csv").read_bytes()))

    def test_build_refuses_when_json_and_csv_youtube_values_disagree(self):
        d = Path(tempfile.mkdtemp())
        works = json.loads(json.dumps(MASTER))
        (d / "m.json").write_text(bmw.to_json_text(works), encoding="utf-8")
        works[3].update(youtube_video_id="dQw4w9WgXcQ", highlight_start_sec=1, highlight_end_sec=9)   # CSV 만 수정된 상황
        (d / "m.csv").write_bytes(bmw.to_csv_bytes(works))
        before = (d / "m.json").read_bytes(), (d / "m.csv").read_bytes()
        self.assertEqual(bmw.main(["--json", str(d / "m.json"), "--csv", str(d / "m.csv")]), 1)
        self.assertEqual(before, ((d / "m.json").read_bytes(), (d / "m.csv").read_bytes()))          # 아무것도 쓰지 않음


if __name__ == "__main__":
    unittest.main(verbosity=2)
