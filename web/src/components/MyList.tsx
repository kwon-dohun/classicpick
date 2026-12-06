"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Gallery } from "@/components/Gallery";
import { ConcertRow } from "@/components/ConcertRow";
import { LoadError, LoadingCards } from "@/components/StateViews";
import { COMPOSERS } from "@/lib/composers";
import { useArchive } from "@/lib/archive";
import { useFavoriteComposers, useFavorites } from "@/lib/favorites";
import { ddayInfo, type DdayInfo } from "@/lib/format";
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

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{children}</p>
);

function SavedRow({ item, big }: { item: Item; big?: boolean }) {
  const { toggle } = useFavorites();
  const past = item.dday.kind === "past";
  return (
    <div className={past ? "opacity-40" : ""}>
      <ConcertRow
        concert={item.concert}
        big={big}
        badge={big && item.dday.kind === "upcoming" ? item.dday.label : undefined}
        trailing={
          <button
            type="button"
            onClick={() => toggle(item.concert.id)}
            aria-label={`${item.concert.title} 저장 해제`}
            className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-velvet"
          >
            <Bookmark className="h-5 w-5 fill-current" aria-hidden />
          </button>
        }
      />
    </div>
  );
}

export function MyList() {
  const { catalog, loading, error } = useCatalog();
  const { ids } = useFavorites();
  const { ids: composerIds, toggle: toggleComposer } = useFavoriteComposers();
  const { shows } = useArchive();
  const [picked, setSeg] = useState<"shelf" | "concerts" | "composers" | null>(null);
  const seg = picked ?? (shows.length ? "shelf" : "concerts");
  const savedComposers = COMPOSERS.filter((c) => composerIds.includes(c.slug));

  const sorted = (() => {
    if (!catalog) return null;
    const set = new Set(ids);
    return sortByDday(catalog.concerts.filter((c) => set.has(c.id)).map((concert) => ({ concert, dday: ddayInfo(concert) })));
  })();
  const total = sorted ? sorted.upcoming.length + sorted.past.length : 0;

  return (
    <div className="mx-auto max-w-3xl px-5 pb-[calc(var(--player-h,0px)+3rem)] pt-8">
      <div className="mb-6 flex gap-1.5" role="group" aria-label="저장 종류">
        {([["shelf", "갤러리"], ["concerts", "저장한 공연"], ["composers", "작곡가"]] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setSeg(k)} aria-pressed={seg === k} className={`press h-11 rounded-full px-5 text-[13px] font-bold ${seg === k ? "bg-ink text-white" : "border border-line text-mute"}`}>{label}</button>
        ))}
      </div>
      <Label>{seg === "shelf" ? `${shows.length} shows` : seg === "concerts" ? `${total} concerts` : `${savedComposers.length} composers`}</Label>
      <h1 className="mt-1 font-display text-[72px] leading-none tracking-[-0.03em]">{seg === "shelf" ? "Gallery" : "Saved"}</h1>

      {seg === "shelf" && <Gallery liveIds={new Set(catalog?.concerts.map((c) => c.id))} />}

      {seg === "composers" && (
        savedComposers.length ? (
          <ul className="mt-6">
            {savedComposers.map((c) => (
              <li key={c.slug} className="flex items-center border-t border-line">
                <Link href={`/composers/${c.slug}`} className="flex h-[88px] flex-1 flex-col justify-center">
                  <span className="font-display text-[44px] italic leading-none tracking-[-0.03em]">{c.name_en}</span>
                  <span className="mt-1 text-[12px] font-light text-mute">{c.name_ko}</span>
                </Link>
                <button type="button" onClick={() => toggleComposer(c.slug)} aria-label={`${c.name_ko} 저장 해제`} className="press flex h-11 w-11 items-center justify-center text-velvet"><Bookmark className="h-5 w-5 fill-current" aria-hidden /></button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-14 text-center">
            <p className="text-[18px] font-bold">아직 저장한 작곡가가 없어요</p>
            <p className="mt-2 text-[14px] font-light text-mute">작곡가 화면 오른쪽 위의 북마크를 누르면 여기에 모여요.</p>
            <Link href="/composers" className="press mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[14px] font-bold text-white">작곡가 둘러보기</Link>
          </div>
        )
      )}

      {seg === "concerts" && loading && <div className="mt-8"><LoadingCards count={2} /></div>}
      {error && <div className="mt-8"><LoadError message={error} /></div>}

      {seg === "concerts" && sorted && total === 0 && (
        <div className="mt-14 flex flex-col items-center text-center">
          <div className="flex h-[176px] w-[128px] items-center justify-center rounded-[64px_64px_6px_6px] border-2 border-dashed border-lilac text-lilac">
            <Bookmark className="h-8 w-8" aria-hidden />
          </div>
          <p className="mt-6 text-[18px] font-bold">아직 저장한 공연이 없어요</p>
          <p className="mt-2 text-[14px] font-light text-mute">공연 상세 오른쪽 위의 북마크를 누르면 여기에 모여요.</p>
          <Link href="/" className="press mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 text-[14px] font-bold text-white">
            일정 둘러보기
          </Link>
        </div>
      )}

      {seg === "concerts" && sorted && sorted.upcoming.length > 0 && (
        <ul className="mt-6" aria-label="다가오는 공연">
          {sorted.upcoming.map((i, n) => (
            <SavedRow key={i.concert.id} item={i} big={n === 0} />
          ))}
        </ul>
      )}

      {seg === "concerts" && sorted && sorted.past.length > 0 && (
        <section className="mt-8" aria-label="지난 공연">
          <Label>Past · {sorted.past.length}</Label>
          <ul className="mt-2">
            {sorted.past.map((i) => (
              <SavedRow key={i.concert.id} item={i} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
