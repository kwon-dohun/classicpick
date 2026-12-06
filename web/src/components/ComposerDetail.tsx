"use client";

import { ArrowLeft, Bookmark, ChevronDown, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ConcertRow } from "@/components/ConcertRow";
import { PlayButton } from "@/components/PlayButton";
import { usePlayer } from "@/components/PlayerProvider";
import { EmptyState, LoadError, LoadingCards } from "@/components/StateViews";
import { eraOf, FACTS, genreSummary, worksOfComposer } from "@/lib/composerWorks";
import { composerEntry } from "@/lib/composerView";
import { trackForWork } from "@/lib/discover";
import type { Composer } from "@/lib/composers";
import type { Concert, MasterWork } from "@/types/domain";
import { useFavoriteComposers } from "@/lib/favorites";
import { useCatalog } from "@/lib/useCatalog";

function ComposerSaveButton({ slug }: { slug: string }) {
  const { isFavorite, toggle } = useFavoriteComposers();
  const on = isFavorite(slug);
  return (
    <button type="button" onClick={() => toggle(slug)} aria-pressed={on} aria-label={on ? "작곡가 저장 해제" : "작곡가 저장하기"} className={`press flex h-11 w-11 items-center justify-center rounded-full ${on ? "text-velvet" : "text-mute"}`}>
      <Bookmark className={`h-5 w-5 ${on ? "fill-current" : ""}`} aria-hidden />
    </button>
  );
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{children}</p>
);

/** 소개 문장이 권하는 곡을 바로 듣게 하는 구간 — 예정 공연이 많이 올라온 곡 순 */
function ListenFirst({ works, concerts }: { works: MasterWork[]; concerts: Concert[] }) {
  const { playQueue } = usePlayer();
  const [all, setAll] = useState(false);
  if (!works.length) return null;
  const tracks = works.map((w) => trackForWork(w, concerts.find((k) => k.programs.some((p) => p.work?.slug === w.slug))));
  const shown = all ? tracks : tracks.slice(0, 4);
  return (
    <section className="mt-8">
      <div className="flex items-center justify-between">
        <Label>Listen first · {works.length}곡</Label>
        <button type="button" onClick={() => playQueue(tracks, 0)} className="press flex h-9 items-center gap-1.5 rounded-full bg-lime px-4 text-[12.5px] font-bold text-ink">
          <Play className="h-3 w-3 fill-current" aria-hidden /> 이어 듣기
        </button>
      </div>
      <ul className="mt-3">
        {shown.map((t) => (
          <li key={t.key} className="flex items-center justify-between gap-3 border-t border-line py-3">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold">{t.work.title_ko}</p>
              <p className="mt-0.5 truncate text-[12px] text-mute">{t.work.highlight_label}</p>
            </div>
            <PlayButton track={t} queue={tracks} />
          </li>
        ))}
      </ul>
      {tracks.length > 4 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="press mt-1 text-[13px] font-bold text-velvet">
          {all ? "접기" : `곡 ${tracks.length - 4}개 더 보기`}
        </button>
      )}
    </section>
  );
}

/** 입문자가 궁금해할 만한 사실 모음 (시대·국적·작품 규모·클픽 수록 곡) */
function MoreAbout({ c, works }: { c: Composer; works: MasterWork[] }) {
  const [open, setOpen] = useState(false);
  const facts = FACTS[c.slug] ?? (c.facts_ko.length ? c.facts_ko : undefined);
  const rows: [string, string][] = [
    ["시대", eraOf(c.born)],
    ["국적", c.country_ko],
    ["생애", `${c.born} — ${c.died} (${c.died - c.born}세)`],
    ...(facts ? ([["작품·기록", facts.join(" · ")]] as [string, string][]) : []),
    ...(works.length ? ([["클픽에서 듣기", `${works.length}곡 · ${genreSummary(works)}`]] as [string, string][]) : []),
  ];
  return (
    <div className="mt-5">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="press flex h-11 items-center gap-1 text-[13px] font-bold text-velvet">
        작곡가 더 알아보기 <ChevronDown className={`h-4 w-4 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="animate-rise mt-1 rounded-2xl bg-white/60 px-4 py-2">
        <p className="py-3 text-[15px] font-light leading-[1.7] tracking-[-0.01em]">{c.bio_ko}</p>
        <dl className="border-t border-line">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-4 border-b border-line py-3 last:border-0">
              <dt className="w-24 shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-mute">{k}</dt>
              <dd className="text-[14px] font-light leading-snug">{v}</dd>
            </div>
          ))}
        </dl>
        </div>
      )}
    </div>
  );
}

export function ComposerDetail({ slug }: { slug: string }) {
  const { catalog, loading, error } = useCatalog();
  if (loading) return <div className="mx-auto max-w-3xl px-5 pt-8"><LoadingCards /></div>;
  if (error || !catalog) return <div className="mx-auto max-w-3xl px-5 pt-8"><LoadError message={error ?? "불러오지 못했어요"} /></div>;
  const e = composerEntry(catalog.concerts, slug);
  if (!e) return <div className="mx-auto max-w-3xl px-5 pt-8"><EmptyState title="작곡가를 찾을 수 없어요">목록에서 다시 골라 주세요.</EmptyState></div>;
  const { composer: c, concerts } = e;
  const works = worksOfComposer(c, catalog.concerts);
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-3">
      <div className="flex items-center justify-between">
        <Link href="/composers" aria-label="작곡가 목록으로" className="press -ml-3 flex h-11 w-11 items-center justify-center"><ArrowLeft className="h-5 w-5" /></Link>
        <ComposerSaveButton slug={c.slug} />
      </div>
      <h1 className="mt-4 font-display text-[clamp(52px,17vw,94px)] italic leading-[0.95] tracking-[-0.045em]">{c.name_en}</h1>
      <p className="mt-2 font-mono text-[11px] text-mute">{c.born} — {c.died} · {c.country_ko}</p>
      <p className="mt-6 max-w-[34em] text-[21px] font-light leading-[1.5] tracking-[-0.03em] text-ink">{c.intro_ko}</p>
      <MoreAbout c={c} works={works} />
      <ListenFirst works={works} concerts={concerts} />
      <div className="mt-10 flex items-baseline justify-between">
        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">Upcoming {concerts.length}</p>
        <Link href="/schedule" className="text-[13px] font-bold text-velvet">전체 일정 →</Link>
      </div>
      <ul className="mt-3">
        {concerts.length ? concerts.map((x, i) => <ConcertRow key={x.id} concert={x} big={i === 0} />) : <li className="border-t border-line py-6 text-sm text-mute">예정된 공연이 없어요.</li>}
      </ul>
    </div>
  );
}
