"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ConcertPoster } from "@/components/ConcertPoster";
import { FavButton } from "@/components/FavButton";
import { isOngoing, KIND_LABEL, kindOf } from "@/lib/filter";
import { ddayInfo, kstParts, venueShort } from "@/lib/format";
import type { Concert } from "@/types/domain";

/** 화면 폭에 따른 열 수 (2 / 3 / 4) */
function useColumns() {
  const [n, setN] = useState(2);
  useEffect(() => {
    const set = () => setN(window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 3 : 2);
    set();
    window.addEventListener("resize", set);
    return () => window.removeEventListener("resize", set);
  }, []);
  return n;
}

function Card({ concert, index }: { concert: Concert; index: number }) {
  const dday = ddayInfo(concert);
  const p = kstParts(concert.concert_date);
  const ongoing = isOngoing(concert);
  const urgent = dday.kind === "today" || (dday.kind === "upcoming" && dday.days <= 7);
  const date = ongoing ? `~${concert.run_end_date!.slice(5, 10).replace("-", ".")}` : `${p.month}.${String(p.day).padStart(2, "0")}`;

  return (
    <li className="animate-rise group" style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}>
      <div className="relative overflow-hidden rounded-[4px] bg-sand">
        <Link href={`/concerts/${encodeURIComponent(concert.id)}`} aria-label={`${concert.title} 상세 보기`} className="block">
          <ConcertPoster
            concert={concert}
            className="!aspect-auto !rounded-none !object-contain transition-transform duration-700 [transition-timing-function:var(--out-expo)] group-hover:scale-[1.03]"
          />
        </Link>
        <FavButton concertId={concert.id} className="absolute right-1.5 top-1.5 !h-8 !w-8 !bg-paper/85 backdrop-blur-md" />
        {urgent && (
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-velvet px-2.5 py-1 text-[11px] font-bold tracking-wide text-white">
            {dday.label}
          </span>
        )}
      </div>
      <Link href={`/concerts/${encodeURIComponent(concert.id)}`} className="mt-3 block">
        <p className="flex items-baseline gap-2">
          <span className="font-display text-[26px] font-medium leading-none tracking-tight text-ink">{date}</span>
          <span className="text-[12px] font-semibold text-mute">{ongoing ? "공연 중" : `${p.weekday}요일`}</span>
        </p>
        <h3 className="mt-1.5 line-clamp-2 break-keep font-display text-[15.5px] font-semibold leading-[1.4] text-ink [text-wrap:balance]">
          {concert.title}
        </h3>
        <p className="mt-1 truncate text-[12.5px] text-mute">
          {venueShort(concert.venue)} · {KIND_LABEL[kindOf(concert)]}
        </p>
      </Link>
    </li>
  );
}

/** 포스터 비율 그대로 높이가 다른 매소너리. 날짜순이 가로로 읽히도록 카드를 열에 번갈아 배치한다 */
export function ConcertMasonry({ concerts }: { concerts: Concert[] }) {
  const cols = useColumns();
  const columns: { c: Concert; i: number }[][] = Array.from({ length: cols }, () => []);
  concerts.forEach((c, i) => columns[i % cols].push({ c, i }));
  return (
    <div className="flex items-start gap-x-3.5 sm:gap-x-5">
      {columns.map((col, k) => (
        <ul key={k} className="flex min-w-0 flex-1 flex-col gap-y-9">
          {col.map(({ c, i }) => (
            <Card key={c.id} concert={c} index={i} />
          ))}
        </ul>
      ))}
    </div>
  );
}
