"use client";

import { Pause, Play } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import { ConcertPoster } from "@/components/ConcertPoster";
import { usePlayer } from "@/components/PlayerProvider";
import { isOngoing, tracksOfConcert } from "@/lib/filter";
import { kstParts, venueShort } from "@/lib/format";
import { priceText } from "@/lib/price";
import type { Concert } from "@/types/domain";

/** 공연 한 줄: 큰 날짜(Serif) · 공연명 · 공연장 · 우측 ▶ 30초 듣기. big=가장 가까운 첫 공연 */
export function ConcertRow({ concert, big = false, sameDay = false, poster = false, sub, badge, trailing, titleNode, onSelect, selected }: { poster?: boolean; sameDay?: boolean; onSelect?: () => void; selected?: boolean; concert: Concert; big?: boolean; sub?: string; titleNode?: ReactNode; badge?: string; trailing?: ReactNode }) {
  const { current, playing, playQueue, togglePlayPause } = usePlayer();
  const tracks = tracksOfConcert(concert);
  const active = tracks.some((t) => t.key === current?.key);
  const p = kstParts(concert.concert_date);
  const ongoing = isOngoing(concert);
  const end = concert.run_end_date?.slice(5, 10).replace("-", ".");
  const date = ongoing && end ? `~${end}` : `${String(p.month).padStart(2, "0")}.${String(p.day).padStart(2, "0")}`;
  const time = `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
  return (
    <li className={`relative flex items-center gap-3 border-t border-line ${big ? "py-5" : "py-4"} ${selected ? "xl:bg-sand/60 xl:-mx-3 xl:px-3 xl:rounded-xl" : ""}`}>
      <Link
        href={`/concerts/${encodeURIComponent(concert.id)}`}
        className="flex min-w-0 flex-1 items-center gap-3"
        aria-label={`${concert.title} 상세`}
        onClick={(e) => {
          // 데스크톱 마스터-디테일에서는 이동 대신 오른쪽 패널을 바꾼다
          if (onSelect && window.matchMedia("(min-width: 1280px)").matches) {
            e.preventDefault();
            onSelect();
          }
        }}
      >
        {poster ? (
          <>
            <span className="w-[68px] shrink-0"><ConcertPoster concert={concert} className="!rounded-lg" /></span>
            <span className="min-w-0 py-0.5">
              <span className="block font-mono text-[12px] tabular-nums text-velvet">{ongoing ? `~${end} 까지` : `${date} (${p.weekday}) ${time}`}</span>
              <span className="mt-0.5 line-clamp-2 block text-[15px] font-bold leading-snug text-ink">{titleNode ?? concert.title}</span>
              <span className="mt-0.5 block truncate text-[12px] text-mute">{sub ?? `${venueShort(concert.venue)}${concert.region ? ` · ${concert.region}` : ""}`}</span>
              {priceText(concert.price_info) && <span className="mt-0.5 block text-[13px] font-semibold text-ink">{priceText(concert.price_info)}</span>}
            </span>
          </>
        ) : sameDay && !ongoing ? (
          // 같은 날 두 번째 이후 공연: 날짜 대신 시각 (날짜가 반복되면 훑기 어렵다)
          <span className="w-[88px] shrink-0 pl-1 font-mono text-[13px] tabular-nums text-mute">{time}</span>
        ) : (
          <span className={`shrink-0 font-display tabular-nums leading-none ${big ? "w-[108px] text-[46px] text-velvet" : "w-[88px] text-[34px] text-ink"}`}>{date}</span>
        )}
        {!poster && <span className="min-w-0">
          {badge && <span className="mb-0.5 block font-mono text-[11px] font-medium text-velvet">{badge}</span>}
          <span className="block truncate text-[15px] font-bold text-ink">{titleNode ?? concert.title}</span>
          <span className="mt-0.5 block truncate text-[12px] text-mute">{sub ?? `${venueShort(concert.venue)}${concert.region ? ` · ${concert.region}` : ""}`}</span>
        </span>}
      </Link>
      {trailing ?? <button
        type="button"
        disabled={!tracks.length}
        onClick={() => (active ? togglePlayPause() : playQueue(tracks, 0))}
        aria-label={`${concert.title} 30초 듣기`}
        className={`press flex h-11 w-11 shrink-0 items-center justify-center rounded-full disabled:opacity-30 ${
          big || active ? "bg-lime text-ink" : "border border-line text-ink"
        }`}
      >
        {active && playing ? <Pause className="h-4 w-4 fill-current" aria-hidden /> : <Play className="h-4 w-4 fill-current" aria-hidden />}
      </button>}
    </li>
  );
}
