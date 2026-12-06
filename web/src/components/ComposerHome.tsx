"use client";

import { Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ConcertPoster } from "@/components/ConcertPoster";
import { isRealPoster } from "@/components/Poster";
import { usePlayer } from "@/components/PlayerProvider";
import { DataSourceNote, EmptyState, LoadError, LoadingCards } from "@/components/StateViews";
import { composerEntries, firstDated } from "@/lib/composerView";
import { tracksOfConcert } from "@/lib/filter";
import { posterProps } from "@/lib/concert";
import { formatDateCompact, venueShort } from "@/lib/format";
import { useCatalog } from "@/lib/useCatalog";
import type { Concert } from "@/types/domain";

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{children}</p>
);

const ROTATE_MS = 5000;

/** 아치 안에 포스터 전체를 넣는다: 흐린 배경으로 아치를 채우고, 글자가 있는 원본은 잘리지 않게 안쪽에 앉힌다 */
function ArchPoster({ concert }: { concert: Concert }) {
  const url = posterProps(concert).posterUrl;
  if (!isRealPoster(url)) return <ConcertPoster concert={concert} className="!h-full !rounded-none" />;
  return (
    <span className="relative block h-full w-full bg-ink">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={`${concert.title} 포스터`} className="absolute bottom-0 left-[10%] w-[80%] rounded-t-md object-contain shadow-lg" />
    </span>
  );
}

/** 홈 = 오늘의 작곡가(가장 가까운 공연이 있는 작곡가) → 가장 가까운 공연 → 30초 먼저 듣기 → NEXT */
export function ComposerHome() {
  const { catalog, loading, error } = useCatalog();
  const { playQueue } = usePlayer();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = catalog ? Math.min(composerEntries(catalog.concerts).length, 6) : 0;
  useEffect(() => {
    if (n < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % n), ROTATE_MS);
    return () => clearInterval(t);
  }, [n, paused]);
  if (loading) return <div className="mx-auto max-w-5xl px-5 pt-8"><LoadingCards /></div>;
  if (error || !catalog) return <div className="mx-auto max-w-5xl px-5 pt-8"><LoadError message={error ?? "불러오지 못했어요"} /></div>;
  const entries = composerEntries(catalog.concerts);
  const top = entries[i % Math.max(n, 1)];
  if (!top) return <div className="mx-auto max-w-5xl px-5 pt-8"><EmptyState title="예정된 공연이 없어요">곧 새 일정이 올라와요.</EmptyState></div>;
  const { composer, concerts } = top;
  const next = firstDated(concerts);
  const tracks = tracksOfConcert(next);

  return (
    <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-8 lg:px-12 lg:pt-14" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div key={composer.slug} className="animate-rise">
      <Label>Today&apos;s composer</Label>
      <Link href={`/composers/${composer.slug}`} className="block">
        <h1 className="mt-2 font-display text-[clamp(56px,19vw,94px)] italic leading-[0.95] tracking-[-0.045em] text-ink lg:relative lg:z-10 lg:text-[clamp(110px,14vw,190px)]">{composer.name_en}</h1>
      </Link>
      <p className="mt-2 font-mono text-[11px] text-mute">{composer.born} — {composer.died}</p>

      <div className="mt-8 flex items-end justify-between gap-4 lg:mt-24 lg:block">
        <div>
          <p className="font-display text-[88px] leading-[0.9] tracking-[-0.04em] tabular-nums text-ink">{concerts.length}</p>
          <p className="mt-2 text-[13px] leading-snug text-mute">
            공연 예정
            <br />
            가장 가까운 건 {formatDateCompact(next.concert_date).slice(0, 5)}
            <br />
            {venueShort(next.venue)}
          </p>
        </div>
        <Link href={`/concerts/${encodeURIComponent(next.id)}`} className="block h-[176px] w-[128px] shrink-0 overflow-hidden rounded-[64px_64px_6px_6px] lg:absolute lg:right-12 lg:top-[17rem] lg:h-[330px] lg:w-[240px] lg:rounded-[120px_120px_8px_8px]" aria-label={`${next.title} 상세`}>
          <ArchPoster concert={next} />
        </Link>
      </div>

      <button
        type="button"
        disabled={!tracks.length}
        onClick={() => playQueue(tracks, 0)}
        className="press mt-8 flex h-[52px] w-full items-center gap-3 rounded-full bg-lime pl-2 pr-6 text-[14px] font-bold text-ink disabled:opacity-40 lg:w-[320px]"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-lime"><Play className="h-4 w-4 fill-current" aria-hidden /></span>
        {tracks.length ? "30초 먼저 듣기" : "하이라이트 준비 중"}
      </button>
      </div>

      {n > 1 && (
        <div className="mt-4 flex items-center" role="group" aria-label="오늘의 작곡가 선택">
          {entries.slice(0, n).map(({ composer: c }, k) => (
            <button key={c.slug} type="button" onClick={() => setI(k)} aria-label={`${c.name_en} 보기`} aria-current={k === i} className="group flex h-11 w-7 items-center">
              <span className={`h-1 rounded-full transition-all ${k === i ? "w-6 bg-ink" : "w-2 bg-ink/25 group-hover:bg-ink/50"}`} />
            </button>
          ))}
        </div>
      )}

      {entries.length > 1 && (
        <div className="mt-12 lg:mt-32">
          <Label>Next</Label>
          <div className="mt-2 flex gap-x-6 gap-y-1 overflow-x-auto pb-2 lg:flex-wrap lg:overflow-visible">
            {entries.filter((e) => e.composer.slug !== composer.slug).slice(0, 11).map(({ composer: c }) => (
              <Link key={c.slug} href={`/composers/${c.slug}`} className="shrink-0 font-display text-[34px] italic tracking-[-0.03em] text-ink/55 hover:text-ink lg:text-[40px]">
                {c.name_en}
              </Link>
            ))}
            <Link href="/composers" className="shrink-0 self-center text-[13px] font-bold text-velvet">전체 {entries.length}명 →</Link>
          </div>
        </div>
      )}
      <DataSourceNote catalog={catalog} />
    </div>
  );
}
