-- 자동 생성 파일 (scripts/build_mock_and_seed.py). 직접 수정하지 마세요.
-- 목업 공연 12개 (가상 데이터). 먼저 schema.sql, seed_master_works.sql 을 실행해야 합니다.
-- 여러 번 실행해도 안전합니다(kopis_id / (concert_id, order_index) 기준 upsert).

begin;

-- MOCK-0001 | 롯데콘서트홀 | 한강 필하모닉 송년음악회 〈베토벤 ‘합창’〉
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0001', '한강 필하모닉 송년음악회 〈베토벤 ‘합창’〉', '롯데콘서트홀', '서울', true, '2026-12-12T19:30:00+09:00'::timestamptz, NULL::date, '[{"name": "한도윤", "role": "지휘"}, {"name": "윤서아", "role": "소프라노"}, {"name": "임채원", "role": "메조소프라노"}, {"name": "강민혁", "role": "테너"}, {"name": "정우진", "role": "바리톤"}, {"name": "한강 필하모닉", "role": "오케스트라"}, {"name": "한강 오라토리오 합창단", "role": "합창"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0001', 'R석 150,000원 / S석 110,000원 / A석 70,000원 / B석 40,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0001"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0001"}]'::jsonb, '베토벤: 에그몬트 서곡 Op.84
- 인터미션 -
베토벤: 교향곡 9번 라단조 ‘합창’ Op.125')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0001') and order_index > 2;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0001'), (select id from public.master_works where slug = 'beethoven-egmont-overture'), '베토벤: 에그몬트 서곡 Op.84', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0001'), (select id from public.master_works where slug = 'beethoven-symphony-9'), '베토벤: 교향곡 9번 라단조 ‘합창’ Op.125', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0002 | 예술의전당 콘서트홀 | 서울아라 심포니 브람스 사이클 II
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0002', '서울아라 심포니 브람스 사이클 II', '예술의전당 콘서트홀', '서울', true, '2026-12-15T20:00:00+09:00'::timestamptz, NULL::date, '[{"name": "마르코 벨로니", "role": "지휘"}, {"name": "서하람", "role": "피아노"}, {"name": "서울아라 심포니", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0002', 'R석 150,000원 / S석 110,000원 / A석 70,000원 / B석 40,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0002"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0002"}]'::jsonb, '브람스: 하이든 주제에 의한 변주곡 Op.56a
J. Brahms — Piano Concerto No. 2 in B-flat major, Op. 83
- Intermission -
브람스 / 교향곡 4번 e단조 작품 98')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0002') and order_index > 3;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0002'), (select id from public.master_works where slug = 'brahms-haydn-variations'), '브람스: 하이든 주제에 의한 변주곡 Op.56a', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0002'), (select id from public.master_works where slug = 'brahms-piano-concerto-2'), 'J. Brahms — Piano Concerto No. 2 in B-flat major, Op. 83', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0002'), (select id from public.master_works where slug = 'brahms-symphony-4'), '브람스 / 교향곡 4번 e단조 작품 98', 3, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0003 | 롯데콘서트홀 | 차이콥스키 갈라 — 신세계 오케스트라 클래식스
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0003', '차이콥스키 갈라 — 신세계 오케스트라 클래식스', '롯데콘서트홀', '서울', true, '2026-12-18T19:30:00+09:00'::timestamptz, NULL::date, '[{"name": "이안 포터필드", "role": "지휘"}, {"name": "류하윤", "role": "바이올린"}, {"name": "신세계 오케스트라 클래식스", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0003', 'R석 120,000원 / S석 90,000원 / A석 60,000원 / B석 30,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0003"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0003"}]'::jsonb, 'Tchaikovsky: Romeo and Juliet, Fantasy Overture
차이콥스키: 바이올린 협주곡 D장조 Op.35
- 휴식 -
차이콥스키: 교향곡 5번 마단조 Op.64')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0003') and order_index > 3;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0003'), (select id from public.master_works where slug = 'tchaikovsky-romeo-and-juliet'), 'Tchaikovsky: Romeo and Juliet, Fantasy Overture', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0003'), (select id from public.master_works where slug = 'tchaikovsky-violin-concerto'), '차이콥스키: 바이올린 협주곡 D장조 Op.35', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0003'), (select id from public.master_works where slug = 'tchaikovsky-symphony-5'), '차이콥스키: 교향곡 5번 마단조 Op.64', 3, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0004 | 예술의전당 콘서트홀 | 크리스마스 클래식 페스티벌 〈호두까기 인형과 사계〉
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0004', '크리스마스 클래식 페스티벌 〈호두까기 인형과 사계〉', '예술의전당 콘서트홀', '서울', true, '2026-12-20T17:00:00+09:00'::timestamptz, NULL::date, '[{"name": "박세린", "role": "지휘"}, {"name": "조은채", "role": "바이올린"}, {"name": "아라 챔버 오케스트라", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0004', 'R석 120,000원 / S석 90,000원 / A석 60,000원 / B석 30,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0004"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0004"}]'::jsonb, '차이콥스키: 호두까기 인형 모음곡 Op.71a
모차르트: 아이네 클라이네 나흐트무지크 K.525
르로이 앤더슨: 썰매 타기 (Sleigh Ride)
- 인터미션 -
비발디: 사계 중 ‘겨울’ Op.8')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0004') and order_index > 4;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0004'), (select id from public.master_works where slug = 'tchaikovsky-nutcracker-suite'), '차이콥스키: 호두까기 인형 모음곡 Op.71a', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0004'), (select id from public.master_works where slug = 'mozart-eine-kleine-nachtmusik'), '모차르트: 아이네 클라이네 나흐트무지크 K.525', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0004'), NULL, '르로이 앤더슨: 썰매 타기 (Sleigh Ride)', 3, NULL, NULL)
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.pending_works (raw_title, concert_id, order_index, suggested_composer, status) values ('르로이 앤더슨: 썰매 타기 (Sleigh Ride)', (select id from public.concerts where kopis_id = 'MOCK-0004'), 3, NULL, 'PENDING')
on conflict (concert_id, raw_title) do nothing;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0004'), (select id from public.master_works where slug = 'vivaldi-four-seasons'), '비발디: 사계 중 ‘겨울’ Op.8', 4, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0005 | 롯데콘서트홀 | 말러 교향곡 5번 — 한강 필하모닉
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0005', '말러 교향곡 5번 — 한강 필하모닉', '롯데콘서트홀', '서울', true, '2026-12-26T19:30:00+09:00'::timestamptz, NULL::date, '[{"name": "한도윤", "role": "지휘"}, {"name": "한강 필하모닉", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0005', 'R석 150,000원 / S석 110,000원 / A석 70,000원 / B석 40,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0005"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0005"}]'::jsonb, 'Wagner: Prelude and Liebestod from Tristan und Isolde
- Intermission -
말러: 교향곡 5번 올림다단조')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0005') and order_index > 2;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0005'), (select id from public.master_works where slug = 'wagner-tristan-prelude-liebestod'), 'Wagner: Prelude and Liebestod from Tristan und Isolde', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0005'), (select id from public.master_works where slug = 'mahler-symphony-5'), '말러: 교향곡 5번 올림다단조', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0006 | 예술의전당 콘서트홀 | 송년 카운트다운 콘서트 〈볼레로〉
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0006', '송년 카운트다운 콘서트 〈볼레로〉', '예술의전당 콘서트홀', '서울', true, '2026-12-31T22:00:00+09:00'::timestamptz, NULL::date, '[{"name": "에밀리오 사르토리", "role": "지휘"}, {"name": "서울아라 심포니", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0006', 'R석 120,000원 / S석 90,000원 / A석 60,000원 / B석 30,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0006"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0006"}]'::jsonb, '로시니: 윌리엄 텔 서곡
드보르자크: 슬라브 무곡 Op.46 중 1번
J. 슈트라우스 2세: 왈츠 ‘봄의 소리’ Op.410
- 인터미션 -
라벨: 볼레로')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0006') and order_index > 4;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0006'), (select id from public.master_works where slug = 'rossini-william-tell-overture'), '로시니: 윌리엄 텔 서곡', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0006'), (select id from public.master_works where slug = 'dvorak-slavonic-dances-op46'), '드보르자크: 슬라브 무곡 Op.46 중 1번', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0006'), NULL, 'J. 슈트라우스 2세: 왈츠 ‘봄의 소리’ Op.410', 3, NULL, NULL)
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.pending_works (raw_title, concert_id, order_index, suggested_composer, status) values ('J. 슈트라우스 2세: 왈츠 ‘봄의 소리’ Op.410', (select id from public.concerts where kopis_id = 'MOCK-0006'), 3, NULL, 'PENDING')
on conflict (concert_id, raw_title) do nothing;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0006'), (select id from public.master_works where slug = 'ravel-bolero'), '라벨: 볼레로', 4, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0007 | 롯데콘서트홀 | 신년 음악회 〈라흐마니노프의 밤〉
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0007', '신년 음악회 〈라흐마니노프의 밤〉', '롯데콘서트홀', '서울', true, '2027-01-08T19:30:00+09:00'::timestamptz, NULL::date, '[{"name": "니콜라이 베리코프", "role": "지휘"}, {"name": "강이준", "role": "피아노"}, {"name": "신세계 오케스트라 클래식스", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0007', 'R석 150,000원 / S석 110,000원 / A석 70,000원 / B석 40,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0007"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0007"}]'::jsonb, '라흐마니노프: 보칼리제 Op.34 No.14
Rachmaninoff — Piano Concerto No. 2 in C minor, Op. 18
- 휴식 -
라흐마니노프: 교향곡 2번 e단조 Op.27')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0007') and order_index > 3;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0007'), NULL, '라흐마니노프: 보칼리제 Op.34 No.14', 1, NULL, NULL)
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.pending_works (raw_title, concert_id, order_index, suggested_composer, status) values ('라흐마니노프: 보칼리제 Op.34 No.14', (select id from public.concerts where kopis_id = 'MOCK-0007'), 1, NULL, 'PENDING')
on conflict (concert_id, raw_title) do nothing;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0007'), (select id from public.master_works where slug = 'rachmaninoff-piano-concerto-2'), 'Rachmaninoff — Piano Concerto No. 2 in C minor, Op. 18', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0007'), (select id from public.master_works where slug = 'rachmaninoff-symphony-2'), '라흐마니노프: 교향곡 2번 e단조 Op.27', 3, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0008 | 예술의전당 콘서트홀 | 보헤미안 랩소디 — 드보르자크의 밤
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0008', '보헤미안 랩소디 — 드보르자크의 밤', '예술의전당 콘서트홀', '서울', true, '2027-01-15T20:00:00+09:00'::timestamptz, NULL::date, '[{"name": "야나 코바르시코바", "role": "지휘"}, {"name": "문지안", "role": "첼로"}, {"name": "한강 필하모닉", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0008', 'R석 150,000원 / S석 110,000원 / A석 70,000원 / B석 40,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0008"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0008"}]'::jsonb, '스메타나: 몰다우 (나의 조국 중)
Dvořák: Cello Concerto in B minor, Op. 104
- 인터미션 -
드보르작: 교향곡 9번 ‘신세계로부터’')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0008') and order_index > 3;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0008'), (select id from public.master_works where slug = 'smetana-vltava'), '스메타나: 몰다우 (나의 조국 중)', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0008'), (select id from public.master_works where slug = 'dvorak-cello-concerto'), 'Dvořák: Cello Concerto in B minor, Op. 104', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0008'), (select id from public.master_works where slug = 'dvorak-symphony-9'), '드보르작: 교향곡 9번 ‘신세계로부터’', 3, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0009 | 롯데콘서트홀 | 러시아 모던 — 프로코피예프와 쇼스타코비치
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0009', '러시아 모던 — 프로코피예프와 쇼스타코비치', '롯데콘서트홀', '서울', true, '2027-01-22T19:30:00+09:00'::timestamptz, NULL::date, '[{"name": "알렉세이 모로조프", "role": "지휘"}, {"name": "백서율", "role": "피아노"}, {"name": "서울아라 심포니", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0009', 'R석 120,000원 / S석 90,000원 / A석 60,000원 / B석 30,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0009"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0009"}]'::jsonb, '프로코피예프: 교향곡 1번 ‘고전’ Op.25
쇼스타코비치: 피아노 협주곡 2번 F장조 Op.102
- 인터미션 -
쇼스타코비치: 교향곡 5번 d단조 Op.47')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0009') and order_index > 3;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0009'), (select id from public.master_works where slug = 'prokofiev-symphony-1'), '프로코피예프: 교향곡 1번 ‘고전’ Op.25', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0009'), (select id from public.master_works where slug = 'shostakovich-piano-concerto-2'), '쇼스타코비치: 피아노 협주곡 2번 F장조 Op.102', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0009'), (select id from public.master_works where slug = 'shostakovich-symphony-5'), '쇼스타코비치: 교향곡 5번 d단조 Op.47', 3, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0010 | 예술의전당 콘서트홀 | 프렌치 컬러스 — 드뷔시, 라벨, 생상스
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0010', '프렌치 컬러스 — 드뷔시, 라벨, 생상스', '예술의전당 콘서트홀', '서울', true, '2027-01-29T19:30:00+09:00'::timestamptz, NULL::date, '[{"name": "클레르 뒤부아", "role": "지휘"}, {"name": "오하린", "role": "피아노"}, {"name": "신세계 오케스트라 클래식스", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0010', 'R석 150,000원 / S석 110,000원 / A석 70,000원 / B석 40,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0010"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0010"}]'::jsonb, '드뷔시: 목신의 오후에의 전주곡
라벨: 피아노 협주곡 G장조
- 인터미션 -
생상스: 교향곡 3번 c단조 ‘오르간’ Op.78')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0010') and order_index > 3;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0010'), (select id from public.master_works where slug = 'debussy-prelude-to-the-afternoon-of-a-faun'), '드뷔시: 목신의 오후에의 전주곡', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0010'), (select id from public.master_works where slug = 'ravel-piano-concerto-g'), '라벨: 피아노 협주곡 G장조', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0010'), (select id from public.master_works where slug = 'saint-saens-symphony-3'), '생상스: 교향곡 3번 c단조 ‘오르간’ Op.78', 3, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0011 | 롯데콘서트홀 | 북유럽의 겨울 — 그리그 & 시벨리우스
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0011', '북유럽의 겨울 — 그리그 & 시벨리우스', '롯데콘서트홀', '서울', true, '2027-02-05T19:30:00+09:00'::timestamptz, NULL::date, '[{"name": "요나스 린드그렌", "role": "지휘"}, {"name": "진도하", "role": "피아노"}, {"name": "한강 필하모닉", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0011', 'R석 120,000원 / S석 90,000원 / A석 60,000원 / B석 30,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0011"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0011"}]'::jsonb, '그리그: 피아노 협주곡 a단조 Op.16
시벨리우스: 슬픈 왈츠 Op.44 No.1
시벨리우스: 핀란디아 Op.26
- 인터미션 -
시벨리우스: 교향곡 2번 D장조 Op.43')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0011') and order_index > 4;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0011'), (select id from public.master_works where slug = 'grieg-piano-concerto'), '그리그: 피아노 협주곡 a단조 Op.16', 1, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0011'), NULL, '시벨리우스: 슬픈 왈츠 Op.44 No.1', 2, NULL, NULL)
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.pending_works (raw_title, concert_id, order_index, suggested_composer, status) values ('시벨리우스: 슬픈 왈츠 Op.44 No.1', (select id from public.concerts where kopis_id = 'MOCK-0011'), 2, NULL, 'PENDING')
on conflict (concert_id, raw_title) do nothing;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0011'), (select id from public.master_works where slug = 'sibelius-finlandia'), '시벨리우스: 핀란디아 Op.26', 3, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0011'), (select id from public.master_works where slug = 'sibelius-symphony-2'), '시벨리우스: 교향곡 2번 D장조 Op.43', 4, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

-- MOCK-0012 | 예술의전당 콘서트홀 | 모차르트 & 하이든 — 서울아라 심포니 신진 작곡가 시리즈
insert into public.concerts (kopis_id, title, venue, region, is_major_hall, concert_date, run_end_date, performers, poster_url, price_info, booking_links, raw_program_text) values ('MOCK-0012', '모차르트 & 하이든 — 서울아라 심포니 신진 작곡가 시리즈', '예술의전당 콘서트홀', '서울', true, '2027-02-12T20:00:00+09:00'::timestamptz, NULL::date, '[{"name": "마르코 벨로니", "role": "지휘"}, {"name": "노아린", "role": "클라리넷"}, {"name": "서울아라 심포니", "role": "오케스트라"}]'::jsonb, 'https://placehold.co/600x800/png?text=MOCK-0012', 'R석 120,000원 / S석 90,000원 / A석 60,000원 / B석 30,000원', '[{"provider": "MOCK 예매처 A", "url": "https://example.com/mock-ticket/a/MOCK-0012"}, {"provider": "MOCK 예매처 B", "url": "https://example.com/mock-ticket/b/MOCK-0012"}]'::jsonb, '안서진 (b.1990): 관현악을 위한 서곡 ‘새벽’ (세계 초연)
모차르트: 클라리넷 협주곡 A장조 K.622
하이든: 교향곡 104번 D장조 ‘런던’ Hob.I:104
- 인터미션 -
모차르트: 교향곡 40번 g단조 K.550')
on conflict (kopis_id) do update set
  title = excluded.title, venue = excluded.venue, region = excluded.region,
  is_major_hall = excluded.is_major_hall, concert_date = excluded.concert_date,
  run_end_date = excluded.run_end_date, performers = excluded.performers,
  poster_url = excluded.poster_url, price_info = excluded.price_info,
  booking_links = excluded.booking_links, raw_program_text = excluded.raw_program_text;
delete from public.concert_programs where concert_id = (select id from public.concerts where kopis_id = 'MOCK-0012') and order_index > 4;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0012'), NULL, '안서진 (b.1990): 관현악을 위한 서곡 ‘새벽’ (세계 초연)', 1, NULL, NULL)
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.pending_works (raw_title, concert_id, order_index, suggested_composer, status) values ('안서진 (b.1990): 관현악을 위한 서곡 ‘새벽’ (세계 초연)', (select id from public.concerts where kopis_id = 'MOCK-0012'), 1, NULL, 'PENDING')
on conflict (concert_id, raw_title) do nothing;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0012'), (select id from public.master_works where slug = 'mozart-clarinet-concerto'), '모차르트: 클라리넷 협주곡 A장조 K.622', 2, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0012'), (select id from public.master_works where slug = 'haydn-symphony-104'), '하이든: 교향곡 104번 D장조 ‘런던’ Hob.I:104', 3, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;
insert into public.concert_programs (concert_id, work_id, raw_title, order_index, match_confidence, match_method) values ((select id from public.concerts where kopis_id = 'MOCK-0012'), (select id from public.master_works where slug = 'mozart-symphony-40'), '모차르트: 교향곡 40번 g단조 K.550', 4, 1.0, 'exact')
on conflict (concert_id, order_index) do update set
  work_id = excluded.work_id, raw_title = excluded.raw_title,
  match_confidence = excluded.match_confidence, match_method = excluded.match_method;

commit;
