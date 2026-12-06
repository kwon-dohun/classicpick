"use client";

import { Bookmark, ChevronRight, Trash2 } from "lucide-react";
import Link from "next/link";
import { ListenAllButton } from "@/components/ListenAllButton";
import { ProgramRow } from "@/components/ProgramRow";
import { DataSourceNote, EmptyState, LoadError, LoadingCards } from "@/components/StateViews";
import { mappedCount } from "@/lib/concert";
import { useFavorites } from "@/lib/favorites";
import { tracksOfConcert } from "@/lib/filter";
import { ddayInfo, formatDateTime, kstParts, performersSummary, venueShort, type DdayInfo } from "@/lib/format";
import { useCatalog } from "@/lib/useCatalog";
import type { Concert } from "@/types/domain";

interface Item {
  concert: Concert;
  dday: DdayInfo;
}

/** 다가오는/진행 중 공연은 D-Day 가 가까운 순, 지난 공연은 최근 순으로 */
export function sortByDday(items: Item[]): { upcoming: Item[]; past: Item[] } {
  const upcoming = items.filter((i) => i.dday.kind !== "past").sort((a, b) => a.dday.days - b.dday.days);
  const past = items.filter((i) => i.dday.kind === "past").sort((a, b) => b.dday.days - a.dday.days);
  return { upcoming, past };
}

function MyCard({ item }: { item: Item }) {
  const { concert, dday } = item;
  const { toggle } = useFavorites();
  const queue = tracksOfConcert(concert);
  const p = kstParts(concert.concert_date);
  const past = dday.kind === "past";

  return (
    <article className={`animate-rise overflow-hidden rounded-3xl border border-line bg-paper ${past ? "opacity-80" : ""}`}>
      <div className="flex">
        <div
          className={`flex w-[88px] shrink-0 flex-col items-center justify-center gap-0.5 px-2 py-4 text-center ${
            past ? "bg-sand text-mute" : "bg-gradient-to-b from-velvet to-velvet-deep text-ivory"
          }`}
        >
          <span className="font-display text-[26px] font-bold leading-none tabular-nums">{dday.label}</span>
          <span className={`mt-1 text-[11px] tabular-nums ${past ? "text-mute" : "text-ivory/80"}`}>
            {p.month}.{p.day} ({p.weekday})
          </span>
        </div>
        <div className="min-w-0 flex-1 p-4">
          <Link href={`/concerts/${encodeURIComponent(concert.id)}`} className="group block">
            <h2 className="line-clamp-2 font-display text-[16px] font-bold leading-snug group-hover:text-velvet">{concert.title}</h2>
          </Link>
          <p className="mt-1 text-xs text-mute">
            {venueShort(concert.venue)} · <span className="tabular-nums">{formatDateTime(concert.concert_date).slice(-5)}</span>
          </p>
          {concert.performers.length > 0 && <p className="mt-0.5 truncate text-xs text-mute">{performersSummary(concert.performers, 2)}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-line/70 bg-ivory/60 p-3">
        <ListenAllButton concert={concert} className="min-w-0 flex-1" />
        <button
          type="button"
          onClick={() => toggle(concert.id)}
          aria-label={`${concert.title} 예습함에서 빼기`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-mute transition hover:bg-rose hover:text-velvet"
        >
          <Trash2 className="h-[18px] w-[18px]" aria-hidden />
        </button>
      </div>

      <details className="group border-t border-line/70">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-ink/80">
          <span>
            프로그램 {concert.programs.length}곡 <span className="text-mute">· 하이라이트 {mappedCount(concert)}곡</span>
          </span>
          <ChevronRight className="h-4 w-4 transition group-open:rotate-90" aria-hidden />
        </summary>
        <ol className="divide-y divide-line/60 px-4 pb-2">
          {concert.programs.map((pr) => (
            <ProgramRow key={`${concert.id}-${pr.order_index}`} concert={concert} program={pr} queue={queue} variant="compact" />
          ))}
        </ol>
        <div className="px-4 pb-4">
          <Link href={`/concerts/${encodeURIComponent(concert.id)}`} className="text-[13px] font-semibold text-velvet hover:underline">
            공연 상세 보기 →
          </Link>
        </div>
      </details>
    </article>
  );
}

export function MyList() {
  const { catalog, loading, error } = useCatalog();
  const { ids } = useFavorites();

  const sorted = (() => {
    if (!catalog) return null;
    const set = new Set(ids);
    const items: Item[] = catalog.concerts.filter((c) => set.has(c.id)).map((concert) => ({ concert, dday: ddayInfo(concert) }));
    return sortByDday(items);
  })();

  return (
    <div className="mx-auto max-w-3xl px-4 pb-[calc(var(--player-h,0px)+2.5rem)]">
      <section className="pb-5 pt-8 sm:pt-12">
        <p className="animate-rise text-[11px] font-bold tracking-[0.32em] text-brass-deep">MY PREVIEW BOX</p>
        <h1 className="animate-rise mt-3 font-display text-[28px] font-bold leading-tight [animation-delay:60ms] sm:text-[36px]">
          내 공연 <span className="text-velvet">예습함</span>
        </h1>
        <p className="animate-rise mt-2 text-sm text-mute [animation-delay:120ms]">
          담아 둔 공연을 D-Day 순으로 모았어요. 공연 전에 하이라이트로 미리 귀를 열어 두세요.
        </p>
      </section>

      {loading && <LoadingCards count={2} />}
      {error && <LoadError message={error} />}

      {sorted && sorted.upcoming.length === 0 && sorted.past.length === 0 && (
        <EmptyState icon={<Bookmark className="h-6 w-6" aria-hidden />} title="아직 담아 둔 공연이 없어요">
          공연 카드의 하트를 눌러 예습함에 담아 보세요.
          <div className="mt-4">
            <Link href="/" className="inline-flex h-10 items-center rounded-full bg-velvet px-5 text-sm font-semibold text-ivory">
              공연 일정 둘러보기
            </Link>
          </div>
        </EmptyState>
      )}

      {sorted && sorted.upcoming.length > 0 && (
        <section aria-label="다가오는 공연" className="space-y-4">
          {sorted.upcoming.map((i) => (
            <MyCard key={i.concert.id} item={i} />
          ))}
        </section>
      )}

      {sorted && sorted.past.length > 0 && (
        <section aria-label="지난 공연" className="mt-8 space-y-4">
          <h2 className="font-display text-base font-bold text-mute">지난 공연</h2>
          {sorted.past.map((i) => (
            <MyCard key={i.concert.id} item={i} />
          ))}
        </section>
      )}

      {catalog && <DataSourceNote catalog={catalog} />}
    </div>
  );
}
