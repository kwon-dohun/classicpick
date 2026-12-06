"use client";

import { ChevronRight, Ticket } from "lucide-react";
import Link from "next/link";
import { ConcertPoster } from "@/components/ConcertPoster";
import { FavButton } from "@/components/FavButton";
import { isRealPoster } from "@/components/Poster";
import { isOngoing, KIND_LABEL, kindOf } from "@/lib/filter";
import { ddayInfo, formatTime, kstParts, priceFrom, safeUrl, venueShort } from "@/lib/format";
import type { Concert } from "@/types/domain";

/** 포스터 피드의 한 화면: 포스터 색이 번진 배경 위에 큰 날짜·제목·예매 버튼 */
export function ConcertSlide({ concert, index, near }: { concert: Concert; index: number; near: boolean }) {
  // 멀리 있는 화면은 이미지·내용을 만들지 않아 450개를 이어 붙여도 가볍다
  if (!near) return <section data-slide data-index={index} aria-hidden className="h-full snap-start snap-always" />;

  const dday = ddayInfo(concert);
  const ongoing = isOngoing(concert) && concert.run_end_date;
  const p = kstParts(concert.concert_date);
  const [, em, ed] = (concert.run_end_date ?? "").slice(0, 10).split("-").map(Number);
  const href = `/concerts/${encodeURIComponent(concert.id)}`;
  const booking = concert.booking_links[0];
  const bookingHref = booking ? safeUrl(booking.url) : null;
  const price = priceFrom(concert.price_info);
  const hasBg = isRealPoster(concert.poster_url);
  const urgent = dday.kind === "today" || (dday.kind === "upcoming" && dday.days <= 7);

  return (
    <section data-slide data-index={index} className="slide relative h-full snap-start snap-always overflow-hidden bg-stage text-white">
      {hasBg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={concert.poster_url!} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-[1.6] object-cover opacity-80 blur-[56px] saturate-[1.6]" />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(120%_70%_at_50%_0%,#3b5bff_0%,#141a3d_55%,#0f1115_100%)]" aria-hidden />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/10 to-black/75" aria-hidden />

      <div className="relative mx-auto flex h-full max-w-md flex-col items-center justify-end px-5 pb-[calc(var(--tabbar-h,0px)+20px)] pt-[150px]">
        <Link href={href} className="reveal mb-5 block w-[min(52vw,26svh,230px)]" style={{ ["--i" as string]: 0 }} aria-label={`${concert.title} 상세 보기`}>
          <ConcertPoster concert={concert} className="!rounded-[22px] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/15" />
        </Link>

        <div className="w-full">
          <div className="reveal flex items-end gap-3" style={{ ["--i" as string]: 1 }}>
            <span className="num-display text-[56px] leading-[0.95]">
              {ongoing ? `~${em}.${ed}` : `${p.month}.${p.day}`}
            </span>
            <span className="pb-1 text-[15px] font-semibold leading-tight text-white/85">
              {ongoing ? "까지 공연 중" : `${p.weekday}요일 ${formatTime(concert.concert_date)}`}
              {urgent && <span className="ml-2 rounded-full bg-brass px-2 py-0.5 text-[12px] font-bold text-white tabular-nums">{dday.label}</span>}
            </span>
          </div>

          <Link href={href} className="reveal mt-2.5 block" style={{ ["--i" as string]: 2 }}>
            <h2 className="line-clamp-2 break-keep text-[24px] font-extrabold leading-[1.3] tracking-tight [text-wrap:balance]">{concert.title}</h2>
          </Link>

          <p className="reveal mt-1.5 flex flex-wrap items-center gap-x-2 text-[14px] text-white/75" style={{ ["--i" as string]: 3 }}>
            <span>{venueShort(concert.venue)}</span>
            <span aria-hidden>·</span>
            <span>{KIND_LABEL[kindOf(concert)]}</span>
            {price && (
              <>
                <span aria-hidden>·</span>
                <span className="tabular-nums">{price}</span>
              </>
            )}
          </p>

          <div className="reveal mt-4 flex items-center gap-2.5" style={{ ["--i" as string]: 4 }}>
            {bookingHref ? (
              <a
                href={bookingHref}
                target="_blank"
                rel="noopener noreferrer"
                className="press flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-white px-4 text-[16px] font-extrabold text-ink"
              >
                <Ticket className="h-5 w-5 shrink-0" aria-hidden />
                <span className="truncate">{booking.provider}에서 예매하기</span>
              </a>
            ) : (
              <Link href={href} className="press flex h-14 flex-1 items-center justify-center gap-1 rounded-2xl bg-white/20 text-[16px] font-bold backdrop-blur-md">
                자세히 보기 <ChevronRight className="h-5 w-5" aria-hidden />
              </Link>
            )}
            <FavButton concertId={concert.id} className="!h-14 !w-14 !rounded-2xl bg-white/15 !text-white backdrop-blur-md hover:!bg-white/25" />
          </div>
        </div>
      </div>
    </section>
  );
}
