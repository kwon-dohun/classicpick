"use client";

import { Ticket } from "lucide-react";
import Link from "next/link";
import { ConcertPoster } from "@/components/ConcertPoster";
import { FavButton } from "@/components/FavButton";
import { ProgramRow } from "@/components/ProgramRow";
import { isOngoing, KIND_LABEL, kindOf, tracksOfConcert } from "@/lib/filter";
import { ddayInfo, formatTime, kstParts, MONTH_EN, performersSummary, priceFrom, safeUrl, venueShort } from "@/lib/format";
import type { Concert } from "@/types/domain";

/** 날짜 블록: 월(영문 약어) / 일(큰 숫자) / 요일·시간. 진행 중인 장기 공연은 종료일 기준으로 "까지"를 보여준다 */
function DateBlock({ concert }: { concert: Concert }) {
  const ongoing = isOngoing(concert) && concert.run_end_date;
  if (ongoing) {
    const [, m, d] = concert.run_end_date!.slice(0, 10).split("-").map(Number);
    return (
      <div className="text-center" aria-label={`${m}월 ${d}일까지`}>
        <div className="text-[11px] font-semibold tracking-[0.14em] text-brass-deep">{MONTH_EN[m - 1]}</div>
        <div className="num-display text-[34px] leading-[1.05] text-ink">{d}</div>
        <div className="mt-0.5 text-[11.5px] font-medium text-mute">까지</div>
      </div>
    );
  }
  const p = kstParts(concert.concert_date);
  return (
    <div className="text-center">
      <div className="text-[11px] font-semibold tracking-[0.14em] text-brass-deep">{MONTH_EN[p.month - 1]}</div>
      <div className="num-display text-[34px] leading-[1.05] text-ink">{p.day}</div>
      <div className="mt-0.5 text-[11.5px] font-medium tabular-nums text-mute">
        {p.weekday} {formatTime(concert.concert_date)}
      </div>
    </div>
  );
}

export function ConcertCard({ concert, index = 0 }: { concert: Concert; index?: number }) {
  const dday = ddayInfo(concert);
  const queue = tracksOfConcert(concert);
  const who = performersSummary(concert.performers, 2);
  const price = priceFrom(concert.price_info);
  const booking = concert.booking_links[0];
  const bookingHref = booking ? safeUrl(booking.url) : null;
  // 카드에는 마스터 곡과 매핑된 프로그램만 최대 3곡. 원문 그대로의 줄(작곡가 단독 줄 등)은 상세 페이지에서만 보여준다
  const mapped = concert.programs.filter((p) => p.work);
  const shown = mapped.slice(0, 3);
  const href = `/concerts/${encodeURIComponent(concert.id)}`;
  const place = `${concert.region && concert.region !== "서울" ? `${concert.region} · ` : ""}${venueShort(concert.venue)}`;

  return (
    <article
      className="animate-rise overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_1px_0_rgba(255,255,255,0.8)_inset,0_14px_30px_-24px_rgba(74,17,38,0.55)]"
      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
    >
      <div className="grid grid-cols-[52px_minmax(0,1fr)_72px] gap-x-3.5 px-4 pb-3 pt-4">
        <DateBlock concert={concert} />

        <Link href={href} className="group min-w-0" aria-label={`${concert.title} 상세 보기`}>
          <h2 className="line-clamp-2 break-keep font-display text-[17px] font-semibold leading-[1.4] text-ink [text-wrap:balance] group-hover:text-velvet">{concert.title}</h2>
          <p className="mt-1.5 truncate text-[13px] text-ink/80">{place}</p>
          {who && <p className="mt-0.5 truncate text-[12.5px] text-mute">{who}</p>}
        </Link>

        <Link href={href} tabIndex={-1} aria-hidden className="block">
          <ConcertPoster concert={concert} className="rounded-[5px] shadow-[0_6px_14px_-8px_rgba(34,24,27,0.7)] ring-1 ring-black/5" />
        </Link>
      </div>

      <div className="flex items-center gap-2 px-4 pb-3.5 text-[12px] text-mute">
        <span className="rounded-full bg-sand px-2.5 py-1 font-medium text-ink/80">{KIND_LABEL[kindOf(concert)]}</span>
        {price && <span className="tabular-nums">{price}</span>}
        <span className={`ml-auto font-semibold tabular-nums ${dday.kind === "upcoming" || dday.kind === "today" ? "text-velvet" : "text-brass-deep"}`}>
          {dday.label}
        </span>
      </div>

      {shown.length > 0 && (
        <ol className="divide-y divide-line/60 border-t border-dashed border-line px-4" aria-label="연주 프로그램">
          {shown.map((p) => (
            <ProgramRow key={`${concert.id}-${p.order_index}`} concert={concert} program={p} queue={queue} variant="compact" />
          ))}
          {mapped.length > shown.length && (
            <li className="py-2.5 text-[12.5px] text-mute">
              <Link href={href} className="font-medium text-velvet">
                외 {mapped.length - shown.length}곡 · 상세에서 보기
              </Link>
            </li>
          )}
        </ol>
      )}

      <div className="flex items-center gap-2 border-t border-line/70 bg-ivory/70 p-3">
        {bookingHref ? (
          <a
            href={bookingHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-velvet px-4 text-[14px] font-semibold text-ivory shadow-[0_10px_20px_-12px_rgba(110,27,56,0.95)] transition active:scale-[0.98]"
          >
            <Ticket className="h-[18px] w-[18px] shrink-0" aria-hidden />
            <span className="truncate">{booking.provider}에서 예매</span>
          </a>
        ) : (
          <Link href={href} className="inline-flex h-11 flex-1 items-center justify-center rounded-full border border-velvet/30 text-[14px] font-semibold text-velvet">
            상세 보기
          </Link>
        )}
        <FavButton concertId={concert.id} className="!h-11 !w-11 border border-line bg-paper" />
      </div>
    </article>
  );
}
