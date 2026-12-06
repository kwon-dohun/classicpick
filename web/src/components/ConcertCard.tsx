"use client";

import { ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import { ConcertPoster } from "@/components/ConcertPoster";
import { DdayChip } from "@/components/DdayChip";
import { FavButton } from "@/components/FavButton";
import { ListenAllButton } from "@/components/ListenAllButton";
import { ProgramRow } from "@/components/ProgramRow";
import { tracksOfConcert } from "@/lib/filter";
import { ddayInfo, formatDateTime, performersSummary, venueShort } from "@/lib/format";
import type { Concert } from "@/types/domain";

export function ConcertCard({ concert, index = 0 }: { concert: Concert; index?: number }) {
  const dday = ddayInfo(concert);
  const queue = tracksOfConcert(concert);
  const who = performersSummary(concert.performers, 2);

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
          <p className="mt-1 text-[13px] font-medium tabular-nums text-brass-deep">{formatDateTime(concert.concert_date)}</p>
          {who && <p className="mt-0.5 truncate text-xs text-mute">{who}</p>}
        </div>
      </div>

      <div className="mx-4 border-t border-dashed border-line" />

      {concert.programs.length > 0 ? (
        <ol className="divide-y divide-line/60 px-4" aria-label="연주 프로그램">
          {concert.programs.map((p) => (
            <ProgramRow key={`${concert.id}-${p.order_index}`} concert={concert} program={p} queue={queue} variant="compact" />
          ))}
        </ol>
      ) : (
        <p className="px-4 py-4 text-sm text-mute">연주 프로그램이 아직 공개되지 않았어요.</p>
      )}

      <div className="flex items-center gap-2 border-t border-line/70 bg-ivory/60 p-3">
        <ListenAllButton concert={concert} className="min-w-0 flex-1" />
        <Link
          href={`/concerts/${encodeURIComponent(concert.id)}`}
          className="inline-flex h-10 shrink-0 items-center gap-0.5 rounded-full px-3 text-sm font-semibold text-velvet transition hover:bg-rose"
        >
          상세 <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
