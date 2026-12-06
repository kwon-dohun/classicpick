"use client";

import { ArrowLeft, ExternalLink } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AttendButton } from "@/components/AttendButton";
import { FavButton } from "@/components/FavButton";
import { ListenAllButton } from "@/components/ListenAllButton";
import { ProgramRow } from "@/components/ProgramRow";
import { DataSourceNote, EmptyState, LoadError } from "@/components/StateViews";
import { isOngoing, tracksOfConcert } from "@/lib/filter";
import { COMPOSERS, composerBySlug } from "@/lib/composers";
import { formatYmd, kstParts, safeUrl, shortComposer, splitPrice, venueShort } from "@/lib/format";
import { useCatalog } from "@/lib/useCatalog";
import type { Concert } from "@/types/domain";

const WEEK_EN: Record<string, string> = { 월: "MON", 화: "TUE", 수: "WED", 목: "THU", 금: "FRI", 토: "SAT", 일: "SUN" };
const Label = ({ children }: { children: ReactNode }) => (
  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{children}</p>
);

export function Detail({ concert, embedded = false }: { concert: Concert; embedded?: boolean }) {
  const queue = tracksOfConcert(concert);
  const prices = splitPrice(concert.price_info);
  const links = concert.booking_links
    .map((b) => ({ ...b, href: safeUrl(b.url) }))
    .filter((b): b is typeof b & { href: string } => b.href !== null);
  const p = kstParts(concert.concert_date);
  const two = (n: number) => String(n).padStart(2, "0");
  const firstWork = concert.programs.find((x) => x.work)?.work;
  // 프로그램의 첫 곡 작곡가를 우선 (사전 순서인 composers[0] 은 연주 순서와 무관)
  const composer = COMPOSERS.find((c) => c.name_full_en === firstWork?.composer_en) ?? composerBySlug(concert.composers[0] ?? "");
  const headName = composer?.name_en ?? (firstWork ? shortComposer(firstWork.composer_ko) : null);
  const who = concert.performers.map((x) => x.name).slice(0, 3).join(", ");

  return (
    <div className={embedded ? "" : "mx-auto max-w-3xl px-5 pb-[calc(var(--player-h,0px)+3rem)] pt-3"}>
      <div className="flex items-center justify-between">
        {embedded ? <span /> : <Link href="/" aria-label="일정으로" className="press -ml-3 flex h-11 w-11 items-center justify-center"><ArrowLeft className="h-5 w-5" aria-hidden /></Link>}
        <div className="flex items-center gap-1"><AttendButton concert={concert} /><FavButton concertId={concert.id} /></div>
      </div>

      <Label>{WEEK_EN[p.weekday] ?? p.weekday} · {two(p.hour)}:{two(p.minute)} · {venueShort(concert.venue)}</Label>
      <p className="mt-1 font-display text-[clamp(88px,32vw,128px)] leading-[0.9] tracking-[-0.04em] tabular-nums text-velvet">{isOngoing(concert) && concert.run_end_date ? `~${concert.run_end_date.slice(5, 10).replace("-", ".")}` : `${two(p.month)}.${two(p.day)}`}</p>
      {headName && <p className="mt-3 font-display text-[40px] italic leading-none tracking-[-0.03em]">{headName}</p>}
      <h1 className="mt-4 text-[18px] font-light leading-snug break-keep">{concert.title}</h1>
      <p className="mt-2 text-[13px] text-mute">
        {[concert.region, who, concert.run_end_date ? `~${formatYmd(concert.run_end_date)}` : null].filter(Boolean).join(" · ")}
      </p>

      <div className="mt-8"><ListenAllButton concert={concert} size="lg" className="w-full sm:w-auto" /></div>

      <section className="mt-10 border-t border-line pt-4" aria-labelledby="program-heading">
        <h2 id="program-heading"><Label>Program · {concert.programs.length}</Label></h2>
        {concert.programs.length > 0 ? (
          <ol className="mt-2 divide-y divide-line/70">
            {concert.programs.map((x) => (
              <ProgramRow key={`${concert.id}-${x.order_index}`} concert={concert} program={x} queue={queue} variant="compact" />
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-mute">연주 프로그램이 아직 공개되지 않았어요.</p>
        )}
      </section>

      {prices.length > 0 && (
        <section className="mt-8" aria-label="가격">
          <Label>Price</Label>
          <ul className="mt-2 space-y-0.5 text-[14px] font-light tabular-nums">{prices.map((x) => <li key={x}>{x}</li>)}</ul>
        </section>
      )}

      <section className="mt-10" aria-labelledby="booking-heading" data-testid="booking-section">
        <h2 id="booking-heading"><Label>Book · 예매는 각 예매처에서</Label></h2>
        {links.length > 0 ? (
          <ul className="mt-3 space-y-2.5">
            {links.map((b, i) => (
              <li key={b.href}>
                <a
                  href={b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="booking-link"
                  aria-label={`${b.provider}에서 예매 (새 탭에서 열림)`}
                  className={`press flex h-14 w-full items-center justify-between rounded-full px-6 text-[15px] font-bold ${i === 0 ? "bg-ink text-white" : "border border-ink/25 text-ink"}`}
                >
                  <span>{b.provider}</span>
                  <ExternalLink className="h-4 w-4" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-mute">예매처 링크가 아직 등록되지 않았어요.</p>
        )}
        <p className="mt-3 text-[12px] text-mute">클픽은 예매를 직접 처리하지 않아요.</p>
      </section>
    </div>
  );
}

export function ConcertDetail({ id }: { id: string }) {
  const { catalog, loading, error } = useCatalog();
  const concert = catalog?.concerts.find((c) => c.id === id) ?? null;

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6" role="status" aria-label="불러오는 중">
        <div className="skeleton h-56 w-full rounded-[28px]" />
        <div className="skeleton mt-4 h-12 w-full rounded-full" />
        <div className="skeleton mt-4 h-48 w-full rounded-3xl" />
      </div>
    );
  }
  if (error) return <div className="mx-auto max-w-3xl px-4 pt-6"><LoadError message={error} /></div>;
  if (!concert) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-8">
        <EmptyState title="공연을 찾을 수 없어요">
          삭제되었거나 잘못된 주소일 수 있어요.
          <div className="mt-4">
            <Link href="/" className="inline-flex h-10 items-center rounded-full bg-velvet px-5 text-sm font-semibold text-ivory">
              공연 일정 보기
            </Link>
          </div>
        </EmptyState>
      </div>
    );
  }
  return (
    <>
      <Detail concert={concert} />
      {catalog && <div className="mx-auto max-w-3xl px-4 pb-[calc(var(--player-h,0px)+2rem)]"><DataSourceNote catalog={catalog} /></div>}
    </>
  );
}
