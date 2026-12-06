"use client";

import { ChevronRight, MapPin, Ticket } from "lucide-react";
import Link from "next/link";
import { ConcertPoster } from "@/components/ConcertPoster";
import { DdayChip } from "@/components/DdayChip";
import { FavButton } from "@/components/FavButton";
import { ListenAllButton } from "@/components/ListenAllButton";
import { ProgramRow } from "@/components/ProgramRow";
import { tracksOfConcert } from "@/lib/filter";
import { ddayInfo, formatDateTime, formatYmd, performersSummary, safeUrl, venueShort } from "@/lib/format";
import { isOngoing } from "@/lib/filter";
import type { Concert } from "@/types/domain";

export function ConcertCard({ concert, index = 0 }: { concert: Concert; index?: number }) {
  const dday = ddayInfo(concert);
  const queue = tracksOfConcert(concert);
  const who = performersSummary(concert.performers, 2);
  const booking = concert.booking_links[0];
  const bookingHref = booking ? safeUrl(booking.url) : null;
  const ongoing = isOngoing(concert);

  return (
    <article
      className="animate-rise overflow-hidden rounded-3xl border border-line bg-paper shadow-[0_18px_40px_-28px_rgba(74,17,38,0.55)]"
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
    >
      <div className="flex gap-3.5 p-4 pb-2">
        <Link href={`/concerts/${encodeURIComponent(concert.id)}`} className="w-[88px] shrink-0" aria-label={`${concert.title} 상세 보기`}>
          <ConcertPoster concert={concert} className="shadow-[0_10px_22px_-12px_rgba(20,8,24,0.7)]" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <DdayChip info={dday} />
            <span className="inline-flex min-w-0 items-center gap-1 text-[11px] font-medium text-mute">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden />
              <span className="truncate">
                {concert.region && concert.region !== "서울" ? `${concert.region} · ` : ""}
                {venueShort(concert.venue)}
              </span>
            </span>
            <span className="ml-auto -mr-1.5 -mt-1.5">
              <FavButton concertId={concert.id} />
            </span>
          </div>
          <Link href={`/concerts/${encodeURIComponent(concert.id)}`} className="group mt-1.5 block">
            <h2 className="line-clamp-2 font-display text-[17px] font-bold leading-snug text-ink group-hover:text-velvet">
              {concert.title}
            </h2>
          </Link>
          <p className="mt-1 text-[13px] font-medium tabular-nums text-brass-deep">{ongoing && concert.run_end_date ? `~ ${formatYmd(concert.run_end_date)} 까지` : formatDateTime(concert.concert_date)}</p>
          {who && <p className="mt-0.5 truncate text-xs text-mute">{who}</p>}
        </div>
      </div>

      {concert.programs.length > 0 && (
        <>
          <div className="mx-4 border-t border-dashed border-line" />
          <ol className="divide-y divide-line/60 px-4" aria-label="연주 프로그램">
            {concert.programs.map((p) => (
              <ProgramRow key={`${concert.id}-${p.order_index}`} concert={concert} program={p} queue={queue} variant="compact" />
            ))}
          </ol>
        </>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-line/70 bg-ivory/60 p-3">
        {bookingHref && (
          <a
            href={bookingHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-velvet px-4 text-sm font-semibold text-ivory shadow-[0_10px_24px_-12px_rgba(110,27,56,0.9)] transition active:scale-[0.98] ${queue.length > 0 ? "basis-full" : ""}`}
          >
            <Ticket className="h-[18px] w-[18px] shrink-0" aria-hidden />
            <span className="truncate">{booking.provider}에서 예매</span>
          </a>
        )}
        {queue.length > 0 && <ListenAllButton concert={concert} className={bookingHref ? "min-w-0 flex-1 !bg-paper !text-velvet !shadow-none border border-velvet/30" : "min-w-0 flex-1"} />}
        <Link
          href={`/concerts/${encodeURIComponent(concert.id)}`}
          className="inline-flex h-11 shrink-0 items-center gap-0.5 rounded-full px-3 text-sm font-semibold text-velvet transition hover:bg-rose"
        >
          상세 <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
