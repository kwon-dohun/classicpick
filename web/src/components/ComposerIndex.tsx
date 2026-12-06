"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LoadError, LoadingCards } from "@/components/StateViews";
import { composerEntries } from "@/lib/composerView";
import { useCatalog } from "@/lib/useCatalog";

export function ComposerIndex() {
  const [q, setQ] = useState("");
  const { catalog, loading, error } = useCatalog();
  if (loading) return <div className="mx-auto max-w-3xl px-5 pt-8"><LoadingCards /></div>;
  if (error || !catalog) return <div className="mx-auto max-w-3xl px-5 pt-8"><LoadError message={error ?? "불러오지 못했어요"} /></div>;
  const term = q.trim().toLowerCase();
  const rows = composerEntries(catalog.concerts)
    .filter(({ composer: c }) => !term || [c.name_en, c.name_full_en, c.name_ko, ...c.aliases_ko, ...c.aliases_en].some((n) => n.toLowerCase().includes(term)))
    .sort((a, b) => a.composer.name_en.localeCompare(b.composer.name_en));
  const letters = [...new Set(rows.map((r) => r.composer.name_en[0].toUpperCase()))];
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-8">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">Composers · {rows.length}</p>
      <h1 className="mt-1 font-display text-[72px] leading-none tracking-[-0.03em]">Index</h1>
      <p className="mt-3 text-[15px] font-light text-mute">이름을 누르면 그 작곡가의 공연만 모아서 보여줘요.</p>
      <label className="relative mt-5 block">
        <span className="sr-only">작곡가 검색</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="작곡가 이름 (예: 쇼팽, Bach)" className="h-12 w-full rounded-full border border-line bg-white/70 pl-11 pr-4 text-[15px] outline-none focus:border-ink" />
      </label>
      <div className="relative mt-6">
        {!rows.length && <p className="border-t border-line py-8 text-sm text-mute">&lsquo;{q}&rsquo;에 맞는 작곡가가 없어요.</p>}
        <ul>
          {rows.map(({ composer: c, concerts }, i) => {
            const first = i === 0 || rows[i - 1].composer.name_en[0] !== c.name_en[0];
            return (
              <li key={c.slug} id={first ? `L-${c.name_en[0].toUpperCase()}` : undefined} className="scroll-mt-20 border-t border-line">
                <Link href={`/composers/${c.slug}`} className="flex h-[88px] items-center justify-between pr-8">
                  <span>
                    <span className="block font-display text-[44px] italic leading-none tracking-[-0.03em] text-ink">{c.name_en}</span>
                    <span className="mt-1 block text-[12px] font-light text-mute">{c.name_ko}</span>
                  </span>
                  <span className="font-mono text-[11px] text-mute">{concerts.length}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {!term && <nav aria-label="알파벳 이동" className="fixed right-1.5 top-1/2 z-30 flex -translate-y-1/2 flex-col font-mono text-[10px] text-mute">
          {letters.map((l) => (
            <a key={l} href={`#L-${l}`} className="flex h-6 w-6 items-center justify-center">{l}</a>
          ))}
        </nav>}
      </div>
    </div>
  );
}
