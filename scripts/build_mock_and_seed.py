#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""목업 공연 12개 -> data/mock_concerts.json + supabase/seed_*.sql 생성기.

- 목업의 모든 곡 slug 는 data/master_works_150.json 과 대조해 존재 여부를 검증한다.
- 공연 정보(오케스트라/연주자/가격/예매 링크)는 모두 가상의 값이다. 실제 공연이 아니다.
  kopis_id 는 'MOCK-0001' 형식으로 실제 KOPIS ID 와 구분된다.

사용: python3 scripts/build_mock_and_seed.py   (프로젝트 루트에서)
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MASTER = ROOT / "data" / "master_works_150.json"
OUT_JSON = ROOT / "data" / "mock_concerts.json"
OUT_SEED_MASTER = ROOT / "supabase" / "seed_master_works.sql"
OUT_SEED_CONCERTS = ROOT / "supabase" / "seed_mock_concerts.sql"

SAC = "예술의전당 콘서트홀"
LOTTE = "롯데콘서트홀"
PRICE = "R석 150,000원 / S석 110,000원 / A석 70,000원 / B석 40,000원"
PRICE_S = "R석 120,000원 / S석 90,000원 / A석 60,000원 / B석 30,000원"
INTERMISSION = "- 인터미션 -"
INTERMISSION_EN = "- Intermission -"
REST = "- 휴식 -"

# 프로그램 한 줄 = (원문 줄, slug 또는 None)   ※ 휴식 표시는 slug 없이 문자열만 넣는다.
# 원문 줄은 일부러 표기 방식을 섞었다 (한글/영문, 콜론/슬래시/대시, 작품번호 표기 차이 등).
CONCERTS = [
    dict(
        kopis_id="MOCK-0001", venue=LOTTE, date="2026-12-12T19:30:00+09:00",
        title="한강 필하모닉 송년음악회 〈베토벤 ‘합창’〉",
        performers=[("한도윤", "지휘"), ("윤서아", "소프라노"), ("임채원", "메조소프라노"),
                    ("강민혁", "테너"), ("정우진", "바리톤"), ("한강 필하모닉", "오케스트라"),
                    ("한강 오라토리오 합창단", "합창")],
        price=PRICE,
        lines=[("베토벤: 에그몬트 서곡 Op.84", "beethoven-egmont-overture"), INTERMISSION,
               ("베토벤: 교향곡 9번 라단조 ‘합창’ Op.125", "beethoven-symphony-9")],
    ),
    dict(
        kopis_id="MOCK-0002", venue=SAC, date="2026-12-15T20:00:00+09:00",
        title="서울아라 심포니 브람스 사이클 II",
        performers=[("마르코 벨로니", "지휘"), ("서하람", "피아노"), ("서울아라 심포니", "오케스트라")],
        price=PRICE,
        lines=[("브람스: 하이든 주제에 의한 변주곡 Op.56a", "brahms-haydn-variations"),
               ("J. Brahms — Piano Concerto No. 2 in B-flat major, Op. 83", "brahms-piano-concerto-2"),
               INTERMISSION_EN,
               ("브람스 / 교향곡 4번 e단조 작품 98", "brahms-symphony-4")],
    ),
    dict(
        kopis_id="MOCK-0003", venue=LOTTE, date="2026-12-18T19:30:00+09:00",
        title="차이콥스키 갈라 — 신세계 오케스트라 클래식스",
        performers=[("이안 포터필드", "지휘"), ("류하윤", "바이올린"), ("신세계 오케스트라 클래식스", "오케스트라")],
        price=PRICE_S,
        lines=[("Tchaikovsky: Romeo and Juliet, Fantasy Overture", "tchaikovsky-romeo-and-juliet"),
               ("차이콥스키: 바이올린 협주곡 D장조 Op.35", "tchaikovsky-violin-concerto"), REST,
               ("차이콥스키: 교향곡 5번 마단조 Op.64", "tchaikovsky-symphony-5")],
    ),
    dict(
        kopis_id="MOCK-0004", venue=SAC, date="2026-12-20T17:00:00+09:00",
        title="크리스마스 클래식 페스티벌 〈호두까기 인형과 사계〉",
        performers=[("박세린", "지휘"), ("조은채", "바이올린"), ("아라 챔버 오케스트라", "오케스트라")],
        price=PRICE_S,
        lines=[("차이콥스키: 호두까기 인형 모음곡 Op.71a", "tchaikovsky-nutcracker-suite"),
               ("모차르트: 아이네 클라이네 나흐트무지크 K.525", "mozart-eine-kleine-nachtmusik"),
               ("르로이 앤더슨: 썰매 타기 (Sleigh Ride)", None), INTERMISSION,
               ("비발디: 사계 중 ‘겨울’ Op.8", "vivaldi-four-seasons")],
    ),
    dict(
        kopis_id="MOCK-0005", venue=LOTTE, date="2026-12-26T19:30:00+09:00",
        title="말러 교향곡 5번 — 한강 필하모닉",
        performers=[("한도윤", "지휘"), ("한강 필하모닉", "오케스트라")],
        price=PRICE,
        lines=[("Wagner: Prelude and Liebestod from Tristan und Isolde", "wagner-tristan-prelude-liebestod"),
               INTERMISSION_EN, ("말러: 교향곡 5번 올림다단조", "mahler-symphony-5")],
    ),
    dict(
        kopis_id="MOCK-0006", venue=SAC, date="2026-12-31T22:00:00+09:00",
        title="송년 카운트다운 콘서트 〈볼레로〉",
        performers=[("에밀리오 사르토리", "지휘"), ("서울아라 심포니", "오케스트라")],
        price=PRICE_S,
        lines=[("로시니: 윌리엄 텔 서곡", "rossini-william-tell-overture"),
               ("드보르자크: 슬라브 무곡 Op.46 중 1번", "dvorak-slavonic-dances-op46"),
               ("J. 슈트라우스 2세: 왈츠 ‘봄의 소리’ Op.410", None), INTERMISSION,
               ("라벨: 볼레로", "ravel-bolero")],
    ),
    dict(
        kopis_id="MOCK-0007", venue=LOTTE, date="2027-01-08T19:30:00+09:00",
        title="신년 음악회 〈라흐마니노프의 밤〉",
        performers=[("니콜라이 베리코프", "지휘"), ("강이준", "피아노"), ("신세계 오케스트라 클래식스", "오케스트라")],
        price=PRICE,
        lines=[("라흐마니노프: 보칼리제 Op.34 No.14", None),
               ("Rachmaninoff — Piano Concerto No. 2 in C minor, Op. 18", "rachmaninoff-piano-concerto-2"), REST,
               ("라흐마니노프: 교향곡 2번 e단조 Op.27", "rachmaninoff-symphony-2")],
    ),
    dict(
        kopis_id="MOCK-0008", venue=SAC, date="2027-01-15T20:00:00+09:00",
        title="보헤미안 랩소디 — 드보르자크의 밤",
        performers=[("야나 코바르시코바", "지휘"), ("문지안", "첼로"), ("한강 필하모닉", "오케스트라")],
        price=PRICE,
        lines=[("스메타나: 몰다우 (나의 조국 중)", "smetana-vltava"),
               ("Dvořák: Cello Concerto in B minor, Op. 104", "dvorak-cello-concerto"), INTERMISSION,
               ("드보르작: 교향곡 9번 ‘신세계로부터’", "dvorak-symphony-9")],
    ),
    dict(
        kopis_id="MOCK-0009", venue=LOTTE, date="2027-01-22T19:30:00+09:00",
        title="러시아 모던 — 프로코피예프와 쇼스타코비치",
        performers=[("알렉세이 모로조프", "지휘"), ("백서율", "피아노"), ("서울아라 심포니", "오케스트라")],
        price=PRICE_S,
        lines=[("프로코피예프: 교향곡 1번 ‘고전’ Op.25", "prokofiev-symphony-1"),
               ("쇼스타코비치: 피아노 협주곡 2번 F장조 Op.102", "shostakovich-piano-concerto-2"), INTERMISSION,
               ("쇼스타코비치: 교향곡 5번 d단조 Op.47", "shostakovich-symphony-5")],
    ),
    dict(
        kopis_id="MOCK-0010", venue=SAC, date="2027-01-29T19:30:00+09:00",
        title="프렌치 컬러스 — 드뷔시, 라벨, 생상스",
        performers=[("클레르 뒤부아", "지휘"), ("오하린", "피아노"), ("신세계 오케스트라 클래식스", "오케스트라")],
        price=PRICE,
        lines=[("드뷔시: 목신의 오후에의 전주곡", "debussy-prelude-to-the-afternoon-of-a-faun"),
               ("라벨: 피아노 협주곡 G장조", "ravel-piano-concerto-g"), INTERMISSION,
               ("생상스: 교향곡 3번 c단조 ‘오르간’ Op.78", "saint-saens-symphony-3")],
    ),
    dict(
        kopis_id="MOCK-0011", venue=LOTTE, date="2027-02-05T19:30:00+09:00",
        title="북유럽의 겨울 — 그리그 & 시벨리우스",
        performers=[("요나스 린드그렌", "지휘"), ("진도하", "피아노"), ("한강 필하모닉", "오케스트라")],
        price=PRICE_S,
        lines=[("그리그: 피아노 협주곡 a단조 Op.16", "grieg-piano-concerto"),
               ("시벨리우스: 슬픈 왈츠 Op.44 No.1", None),
               ("시벨리우스: 핀란디아 Op.26", "sibelius-finlandia"), INTERMISSION,
               ("시벨리우스: 교향곡 2번 D장조 Op.43", "sibelius-symphony-2")],
    ),
    dict(
        kopis_id="MOCK-0012", venue=SAC, date="2027-02-12T20:00:00+09:00",
        title="모차르트 & 하이든 — 서울아라 심포니 신진 작곡가 시리즈",
        performers=[("마르코 벨로니", "지휘"), ("노아린", "클라리넷"), ("서울아라 심포니", "오케스트라")],
        price=PRICE_S,
        lines=[("안서진 (b.1990): 관현악을 위한 서곡 ‘새벽’ (세계 초연)", None),
               ("모차르트: 클라리넷 협주곡 A장조 K.622", "mozart-clarinet-concerto"),
               ("하이든: 교향곡 104번 D장조 ‘런던’ Hob.I:104", "haydn-symphony-104"), INTERMISSION,
               ("모차르트: 교향곡 40번 g단조 K.550", "mozart-symphony-40")],
    ),
]


def build_concert_json(c, valid_slugs):
    programs, raw_lines = [], []
    order = 0
    for item in c["lines"]:
        if isinstance(item, str):  # 휴식 표시 줄
            raw_lines.append(item)
            continue
        raw, slug = item
        raw_lines.append(raw)
        order += 1
        if slug is not None and slug not in valid_slugs:
            raise SystemExit(f"[{c['kopis_id']}] master_works_150.json 에 없는 slug: {slug}")
        programs.append({
            "order_index": order,
            "raw_title": raw,
            "work_slug": slug,          # 프론트가 master_works_150.json 과 조인할 때 쓰는 키
            "work_id": None,            # UUID 는 DB 적재 후에만 존재 -> 목업에서는 항상 null
            "match_confidence": 1.0 if slug else None,
            "match_method": "exact" if slug else None,
        })
    mapped = [p for p in programs if p["work_slug"]]
    if not (2 <= len(mapped) <= 3):
        raise SystemExit(f"[{c['kopis_id']}] 매핑된 곡이 2~3개가 아님: {len(mapped)}")
    n = c["kopis_id"].split("-")[1]
    return {
        "kopis_id": c["kopis_id"],
        "title": c["title"],
        "venue": c["venue"],
        "region": "서울",                 # 목업 공연장 2곳은 모두 서울의 주요 클래식 전용홀
        "is_major_hall": True,
        "concert_date": c["date"],
        "run_end_date": None,
        "performers": [{"name": n_, "role": r_} for n_, r_ in c["performers"]],
        "poster_url": f"https://placehold.co/600x800/png?text=MOCK-{n}",
        "price_info": c["price"],
        "booking_links": [
            {"provider": "MOCK 예매처 A", "url": f"https://example.com/mock-ticket/a/{c['kopis_id']}"},
            {"provider": "MOCK 예매처 B", "url": f"https://example.com/mock-ticket/b/{c['kopis_id']}"},
        ],
        "raw_program_text": "\n".join(raw_lines),
        "programs": programs,
    }


# ---------------------------------------------------------------- SQL helpers
def q(v):
    """SQL 리터럴"""
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def qjson(v):
    return q(json.dumps(v, ensure_ascii=False)) + "::jsonb"


def qarr(items):
    return "ARRAY[" + ", ".join(q(i) for i in items) + "]::text[]"


def build_seed_master(works):
    cols = ("slug, composer_ko, composer_en, title_ko, title_en, aliases, category, instrument, "
            "highlight_label, highlight_cue_guide, one_line_note, mood_tags, youtube_search_query, "
            "youtube_video_id, highlight_start_sec, highlight_end_sec")
    rows = []
    for w in works:
        rows.append("  (" + ", ".join([
            q(w["slug"]), q(w["composer_ko"]), q(w["composer_en"]), q(w["title_ko"]), q(w["title_en"]),
            qarr(w["aliases"]), q(w["category"]), q(w["instrument"]), q(w["highlight_label"]),
            q(w["highlight_cue_guide"]), q(w["one_line_note"]), qarr(w["mood_tags"]), q(w["youtube_search_query"]),
            q(w["youtube_video_id"]), q(w["highlight_start_sec"]), q(w["highlight_end_sec"]),
        ]) + ")")
    return (
        "-- 자동 생성 파일 (scripts/build_mock_and_seed.py). 직접 수정하지 마세요.\n"
        "-- 1단계 master_works_150.json 150곡을 master_works 에 넣습니다.\n"
        "-- 이미 존재하는 slug 는 건드리지 않습니다 -> 직접 입력한 유튜브 정보가 보호됩니다.\n"
        "--   (예외: 분위기 태그 mood_tags 만 갱신합니다. 기존 DB 에 태그를 채우기 위함)\n"
        "-- 실행 순서: schema.sql -> seed_master_works.sql -> seed_mock_concerts.sql\n\n"
        f"insert into public.master_works ({cols}) values\n" + ",\n".join(rows) +
        "\non conflict (slug) do update set mood_tags = excluded.mood_tags;\n"
    )


def build_seed_concerts(concerts):
    out = [
        "-- 자동 생성 파일 (scripts/build_mock_and_seed.py). 직접 수정하지 마세요.",
        "-- 목업 공연 12개 (가상 데이터). 먼저 schema.sql, seed_master_works.sql 을 실행해야 합니다.",
        "-- 여러 번 실행해도 안전합니다(kopis_id / (concert_id, order_index) 기준 upsert).",
        "",
        "begin;",
        "",
    ]
    for c in concerts:
        kid = c["kopis_id"]
        out.append(f"-- {kid} | {c['venue']} | {c['title']}")
        out.append(
            "insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, "
            "performers, poster_url, price_info, booking_links, raw_program_text) values ("
            + ", ".join([q(kid), q(c["title"]), q(c["venue"]), q(c["region"]),
                         "true" if c["is_major_hall"] else "false", q(c["concert_date"]) + "::timestamptz",
                         q(c["run_end_date"]) + "::date", qjson(c["performers"]), q(c["poster_url"]),
                         q(c["price_info"]), qjson(c["booking_links"]), q(c["raw_program_text"])])
            + ")\n"
            "on conflict (kopis_id) do update set\n"
            "  title = excluded.title, venue = excluded.venue, region = excluded.region,\n"
            "  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,\n"
            "  run_end_date = excluded.run_end_date, performers = excluded.performers,\n"
            "  poster_url = excluded.poster_url, price_info = excluded.price_info,\n"
            "  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;"
        )
        # 이전에 더 많은 곡이 있었다면 정리
        out.append(
            f"delete from public.concert_programs where concert_id = (select id from public.concerts "
            f"where kopis_id = {q(kid)}) and order_index > {len(c['programs'])};"
        )
        for p in c["programs"]:
            work = (f"(select id from public.master_works where slug = {q(p['work_slug'])})"
                    if p["work_slug"] else "NULL")
            out.append(
                "insert into public.concert_programs (concert_id, work_id, raw_title, order_index, "
                "match_confidence, match_method) values ("
                f"(select id from public.concerts where kopis_id = {q(kid)}), {work}, {q(p['raw_title'])}, "
                f"{p['order_index']}, {q(p['match_confidence'])}, {q(p['match_method'])})\n"
                "on conflict (concert_id, order_index) do update set\n"
                "  work_id = excluded.work_id, raw_title = excluded.raw_title,\n"
                "  match_confidence = excluded.match_confidence, match_method = excluded.match_method;"
            )
            if not p["work_slug"]:
                out.append(
                    "insert into public.pending_works (raw_title, concert_id, order_index, suggested_composer, status) values ("
                    f"{q(p['raw_title'])}, (select id from public.concerts where kopis_id = {q(kid)}), "
                    f"{p['order_index']}, NULL, 'PENDING')\n"
                    "on conflict (concert_id, raw_title) do nothing;"
                )
        out.append("")
    out.append("commit;")
    return "\n".join(out) + "\n"


def main():
    works = json.loads(MASTER.read_text(encoding="utf-8"))
    valid_slugs = {w["slug"] for w in works}
    if len(works) != 150:
        sys.exit(f"master_works_150.json 이 150곡이 아님: {len(works)}")

    concerts = [build_concert_json(c, valid_slugs) for c in CONCERTS]
    if len(concerts) != 12 or len({c["kopis_id"] for c in concerts}) != 12:
        sys.exit("공연이 12개가 아니거나 kopis_id 중복")

    doc = {
        "_meta": {
            "description": "ClassicPick 3단계 프론트 개발용 목업 공연 12개. 모든 공연/연주자/가격/예매 링크는 가상의 값입니다. region/is_major_hall 은 수집 데이터와 같은 형식입니다.",
            "venues": [SAC, LOTTE],
            "how_to_join": "programs[].work_slug 를 data/master_works_150.json 의 slug 와 조인하세요. "
                           "work_slug 가 null 이면 마스터에 없는 곡이므로 raw_title 로 Fallback UI 를 그립니다.",
            "work_id_note": "work_id 는 Supabase 적재 후에만 UUID 가 생기므로 목업에서는 항상 null 입니다.",
        },
        "concerts": concerts,
    }
    OUT_JSON.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    OUT_SEED_MASTER.write_text(build_seed_master(works), encoding="utf-8")
    OUT_SEED_CONCERTS.write_text(build_seed_concerts(concerts), encoding="utf-8")

    unmapped = sum(1 for c in concerts for p in c["programs"] if not p["work_slug"])
    print(f"OK: 공연 {len(concerts)}개, 매핑 곡 {sum(len(c['programs']) for c in concerts) - unmapped}개, "
          f"미매핑 곡 {unmapped}개")
    print(f" -> {OUT_JSON}\n -> {OUT_SEED_MASTER}\n -> {OUT_SEED_CONCERTS}")


if __name__ == "__main__":
    main()
