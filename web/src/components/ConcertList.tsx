"use client";

import Link from "next/link";
import { ConcertPoster } from "@/components/ConcertPoster";
import { FavButton } from "@/components/FavButton";
import { effectiveDay, isOngoing, KIND_LABEL, kindOf } from "@/lib/filter";
import { ddayInfo, formatTime, kstParts, performersSummary, priceFrom, safeUrl, venueShort } from "@/lib/format";
import type { Concert } from "@/types/domain";

function groupLabel(c: Concert, today: number): string {
  if (isOngoing(c)) return "지금 진행 중";
  const p = kstParts(c.concert_date);
  const diff = effectiveDay(c) - today;
  const rel = diff === 0 ? "오늘 · " : diff === 1 ? "내일 · " : "";
  return `${rel}${p.month}월 ${p.day}일 ${p.weekday}요일`;
}

function Row({ concert }: { concert: Concert }) {
  const href = `/concerts/${encodeURIComponent(concert.id)}`;
  const dday = ddayInfo(concert);
  const booking = concert.booking_links[0];
  const bookingHref = booking ? safeUrl(booking.url) : null;
  const price = priceFrom(concert.price_info);
  const who = performersSummary(concert.performers, 2);
  const urgent = dday.kind === "today" || (dday.kind === "upcoming" && dday.days <= 7);
  const ongoing = isOngoing(concert);

  return (
    <li className="relative flex gap-3.5 px-4 py-4">
      <Link href={href} className="press block w-[76px] shrink-0" aria-label={`${concert.title} 상세 보기`}>
        <ConcertPoster concert={concert} className="!rounded-xl ring-1 ring-black/5" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[12.5px] text-mute">
          <span className="truncate">{venueShort(concert.venue)}</span>
          <span aria-hidden>·</span>
          <span className="shrink-0">{KIND_LABEL[kindOf(concert)]}</span>
        </p>
        <Link href={href} className="block">
          <h3 className="mt-1 line-clamp-2 break-keep text-[16.5px] font-bold leading-[1.4] tracking-tight text-ink [text-wrap:balance]">{concert.title}</h3>
        </Link>
        <p className="mt-1.5 text-[13.5px] tabular-nums text-ink/80">
          {ongoing ? `~${concert.run_end_date!.slice(5, 10).replace("-", ".")}까지` : formatTime(concert.concert_date)}
          {price && <span className="text-mute"> · {price}</span>}
        </p>
        {who && <p className="mt-0.5 truncate text-[12.5px] text-mute">{who}</p>}
        <div className="mt-2.5 flex items-center gap-2">
          {bookingHref && (
            <a
              href={bookingHref}
              target="_blank"
              rel="noopener noreferrer"
              className="press inline-flex h-9 items-center rounded-full bg-rose px-4 text-[13.5px] font-bold text-velvet"
            >
              예매하기
            </a>
          )}
          {urgent && <span className="text-[13px] font-bold tabular-nums text-brass">{dday.label}</span>}
        </div>
      </div>
      <FavButton concertId={concert.id} className="!-mr-2 -mt-1 self-start" />
    </li>
  );
}

/** 날짜별로 묶은 목록: 큰 날짜 제목 아래 흰 박스 하나에 공연들이 구분선으로 나뉜다 */
export function ConcertList({ concerts }: { concerts: Concert[] }) {
  const today = effectiveDay({ concert_date: new Date().toISOString(), run_end_date: null });
  const groups: { label: string; items: Concert[] }[] = [];
  for (const c of concerts) {
    const label = groupLabel(c, today);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(c);
    else groups.push({ label, items: [c] });
  }
  return (
    <div className="space-y-7">
      {groups.map((g) => (
        <section key={g.label} aria-label={g.label}>
          <h2 className="px-1 pb-2.5 text-[19px] font-extrabold tracking-tight text-ink">{g.label}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-[24px] bg-paper shadow-[0_2px_14px_-6px_rgba(25,31,40,0.1)]">
            {g.items.map((c) => (
              <Row key={c.id} concert={c} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
