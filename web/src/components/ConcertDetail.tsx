"use client";

import { ArrowLeft, CalendarDays, ExternalLink, MapPin, Ticket, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConcertPoster } from "@/components/ConcertPoster";
import { DdayChip } from "@/components/DdayChip";
import { FavButton } from "@/components/FavButton";
import { ListenAllButton } from "@/components/ListenAllButton";
import { ProgramRow } from "@/components/ProgramRow";
import { DataSourceNote, EmptyState, LoadError } from "@/components/StateViews";
import { tracksOfConcert } from "@/lib/filter";
import { ddayInfo, formatDateTime, formatYmd, safeUrl, splitPrice } from "@/lib/format";
import { useCatalog } from "@/lib/useCatalog";
import type { Concert } from "@/types/domain";

function MetaRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 py-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sand text-velvet">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold tracking-wider text-brass-deep">{label}</p>
        <div className="mt-0.5 text-[15px] leading-relaxed text-ink">{children}</div>
      </div>
    </div>
  );
}

function Detail({ concert }: { concert: Concert }) {
  const dday = ddayInfo(concert);
  const queue = tracksOfConcert(concert);
  const prices = splitPrice(concert.price_info);
  const links = concert.booking_links
    .map((b) => ({ ...b, href: safeUrl(b.url) }))
    .filter((b): b is typeof b & { href: string } => b.href !== null);

  return (
    <div className="mx-auto max-w-3xl px-4 pb-[calc(var(--player-h,0px)+6rem)] pt-4">
      <Link href="/" className="inline-flex h-9 items-center gap-1.5 rounded-full pr-3 text-sm font-semibold text-ink/70 hover:text-velvet">
        <ArrowLeft className="h-4 w-4" aria-hidden /> 일정으로
      </Link>

      <section className="animate-rise relative mt-2 overflow-hidden rounded-[28px] bg-gradient-to-br from-velvet to-stage p-5 text-ivory sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brass/20 blur-3xl" aria-hidden />
        <div className="relative flex gap-4 sm:gap-6">
          <div className="w-[38%] max-w-[200px] shrink-0">
            <ConcertPoster concert={concert} className="shadow-[0_20px_40px_-14px_rgba(0,0,0,0.7)]" />
          </div>
          <div className="min-w-0 flex-1 self-end">
            <div className="flex flex-wrap items-center gap-2">
              <DdayChip info={dday} />
              <span className="text-xs text-ivory/70">{concert.venue}</span>
            </div>
            <h1 className="mt-2 font-display text-[22px] font-bold leading-snug sm:text-[28px]">{concert.title}</h1>
            <p className="mt-2 text-sm font-medium tabular-nums text-brass">{formatDateTime(concert.concert_date)}</p>
          </div>
        </div>
      </section>

      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <ListenAllButton concert={concert} size="lg" className="sm:flex-1" />
      </div>

      <section className="mt-5 divide-y divide-line/70 rounded-3xl border border-line bg-paper px-4" aria-label="공연 정보">
        <MetaRow icon={<CalendarDays className="h-4 w-4" aria-hidden />} label="일시">
          {formatDateTime(concert.concert_date)}
          {concert.run_end_date && <span className="text-mute"> ~ {formatYmd(concert.run_end_date)}</span>}
        </MetaRow>
        <MetaRow icon={<MapPin className="h-4 w-4" aria-hidden />} label="공연장">
          {concert.venue}
        </MetaRow>
        <MetaRow icon={<Users className="h-4 w-4" aria-hidden />} label="출연진">
          {concert.performers.length > 0 ? (
            <ul className="space-y-0.5">
              {concert.performers.map((p, i) => (
                <li key={`${p.name}-${i}`}>
                  {p.role && <span className="mr-2 text-xs font-semibold text-mute">{p.role}</span>}
                  {p.name}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-mute">출연진 정보가 아직 없어요</span>
          )}
        </MetaRow>
        <MetaRow icon={<Ticket className="h-4 w-4" aria-hidden />} label="가격">
          {prices.length > 0 ? (
            <ul className="space-y-0.5 tabular-nums">
              {prices.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            <span className="text-mute">가격 정보가 아직 없어요</span>
          )}
        </MetaRow>
      </section>

      <section className="mt-6" aria-labelledby="booking-heading" data-testid="booking-section">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="booking-heading" className="font-display text-lg font-bold">
            예매처
          </h2>
          <p className="text-xs text-mute">클릭하면 예매처가 새 탭에서 열려요</p>
        </div>
        {links.length > 0 ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {links.map((b, i) => (
              <li key={b.href}>
                <a
                  href={b.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="booking-link"
                  aria-label={`${b.provider}에서 예매 (새 탭에서 열림)`}
                  className={`flex h-12 w-full items-center justify-between gap-2 rounded-full px-5 text-[15px] font-semibold transition active:scale-[0.98] ${
                    i === 0
                      ? "bg-velvet text-white hover:bg-velvet-deep"
                      : "border border-line bg-paper text-ink hover:border-velvet/40"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Ticket className="h-[18px] w-[18px] shrink-0" aria-hidden />
                    <span className="truncate">{b.provider}에서 예매</span>
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-2xl bg-sand/70 px-4 py-3 text-sm text-mute">예매처 링크가 아직 등록되지 않았어요.</p>
        )}
      </section>

      <section className="mt-9" aria-labelledby="program-heading">
        <div className="flex items-end justify-between">
          <h2 id="program-heading" className="font-display text-xl font-bold">
            연주 프로그램
          </h2>
          <p className="text-xs text-mute">
            {concert.programs.length}곡 · 하이라이트 {queue.length}곡
          </p>
        </div>
        {concert.programs.length > 0 ? (
          <ol className="mt-3 space-y-3">
            {concert.programs.map((p) => (
              <ProgramRow key={`${concert.id}-${p.order_index}`} concert={concert} program={p} queue={queue} variant="full" />
            ))}
          </ol>
        ) : (
          <p className="mt-3 rounded-2xl bg-sand/70 px-4 py-3 text-sm text-mute">연주 프로그램이 아직 공개되지 않았어요.</p>
        )}
      </section>

      {links[0] && (
        <div className="fixed inset-x-0 bottom-[var(--player-h,0px)] z-40 border-t border-line bg-paper/90 px-4 py-3 backdrop-blur-xl">
          <div className="mx-auto flex max-w-3xl gap-2.5">
            <a
              href={links[0].href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${links[0].provider}에서 예매 (새 탭에서 열림)`}
              className="press flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-velvet text-base font-bold text-white"
            >
              <Ticket className="h-5 w-5" aria-hidden /> {links[0].provider}에서 예매하기
            </a>
            <FavButton concertId={concert.id} variant="full" />
          </div>
        </div>
      )}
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
