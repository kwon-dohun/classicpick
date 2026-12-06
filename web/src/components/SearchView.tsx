"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { ConcertRow } from "@/components/ConcertRow";
import { upcoming } from "@/lib/composerView";
import { COMPOSERS } from "@/lib/composers";
import { buildHaystack, isOngoing, matchesQuery } from "@/lib/filter";
import { ddayInfo } from "@/lib/format";
import { useCatalog } from "@/lib/useCatalog";
import type { MasterWork } from "@/types/domain";

const KEY = "classicpick:recent-search:v1";
const noop = () => () => {};
const readRecent = (): string => (typeof window === "undefined" ? "[]" : (window.localStorage.getItem(KEY) ?? "[]"));

const Label = ({ children }: { children: ReactNode }) => (
  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{children}</p>
);

/** 검색어를 라임 밑줄로 강조 */
function Hl({ text, q }: { text: string; q: string }) {
  const tokens = q.trim().split(/\s+/).filter(Boolean).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!tokens.length) return <>{text}</>;
  return (
    <>
      {text.split(new RegExp(`(${tokens.join("|")})`, "gi")).map((part, i) =>
        i % 2 ? <mark key={i} className="bg-transparent text-inherit underline decoration-lime decoration-[3px] underline-offset-2">{part}</mark> : part,
      )}
    </>
  );
}

const lower = (...s: (string | null | undefined)[]) => s.filter(Boolean).join(" \n ").toLowerCase();

export function SearchView() {
  const router = useRouter();
  const { catalog } = useCatalog();
  const [q, setQ] = useState("");
  const recentRaw = useSyncExternalStore(noop, readRecent, () => "[]");
  const recent: string[] = useMemo(() => { try { return JSON.parse(recentRaw) as string[]; } catch { return []; } }, [recentRaw]);
  const [saved, setSaved] = useState<string[] | null>(null);
  const recents = saved ?? recent;

  const remember = (term: string) => {
    const t = term.trim();
    if (!t) return;
    const next = [t, ...recents.filter((x) => x !== t)].slice(0, 6);
    setSaved(next);
    try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 저장 불가여도 검색은 동작 */ }
  };

  const data = useMemo(() => {
    const concerts = upcoming(catalog?.concerts ?? []);
    const works = new Map<string, { work: MasterWork; concertId: string; count: number }>();
    for (const c of concerts) for (const p of c.programs) if (p.work) {
      const e = works.get(p.work.slug);
      if (e) e.count++; else works.set(p.work.slug, { work: p.work, concertId: c.id, count: 1 });
    }
    return { concerts, hay: new Map(concerts.map((c) => [c.id, buildHaystack(c)])), works: [...works.values()] };
  }, [catalog]);

  const term = q.trim();
  const res = useMemo(() => {
    if (!term) return null;
    return {
      works: data.works.filter((w) => matchesQuery(lower(w.work.title_ko, w.work.title_en, w.work.composer_ko, w.work.composer_en, ...w.work.aliases), term)).slice(0, 6),
      concerts: data.concerts.filter((c) => matchesQuery(data.hay.get(c.id) ?? "", term)),
      composers: COMPOSERS.filter((c) => matchesQuery(lower(c.name_ko, c.name_en, c.name_full_en), term)),
    };
  }, [term, data]);

  const thisWeek = data.concerts.filter((c) => !isOngoing(c) && ddayInfo(c).days <= 7).slice(0, 2);
  const topComposers = COMPOSERS.slice(0, 14);

  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-3">
      <form
        className="flex items-center gap-3"
        role="search"
        onSubmit={(e) => { e.preventDefault(); remember(q); }}
      >
        <label className={`flex h-12 flex-1 items-center gap-2 rounded-full border-[1.5px] bg-paper px-4 focus-within:border-ink ${term ? "border-ink" : "border-line"}`}>
          <Search className="h-[18px] w-[18px] shrink-0 text-mute" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="작곡가, 곡명, 공연명, 연주자"
            aria-label="검색어"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none focus-visible:!outline-none placeholder:text-faint"
          />
          {q && <button type="button" onClick={() => setQ("")} aria-label="지우기" className="flex h-6 w-6 items-center justify-center rounded-full bg-sand"><X className="h-3.5 w-3.5" aria-hidden /></button>}
        </label>
        <button type="button" onClick={() => router.back()} className="press h-11 shrink-0 text-[14px] font-bold">취소</button>
      </form>

      {!res && (
        <div className="mt-8 space-y-9">
          {recents.length > 0 && (
            <section>
              <Label>Recent</Label>
              <div className="mt-3 flex flex-wrap gap-2">
                {recents.map((r) => <button key={r} type="button" onClick={() => setQ(r)} className="press h-9 rounded-full border border-line px-4 text-[13px]">{r}</button>)}
              </div>
            </section>
          )}
          <section>
            <Label>Composers</Label>
            <div className="mt-2 flex flex-wrap gap-x-5">
              {topComposers.map((c) => <Link key={c.slug} href={`/composers/${c.slug}`} className="font-display text-[28px] italic tracking-[-0.03em] text-ink/75 hover:text-ink">{c.name_en}</Link>)}
            </div>
          </section>
          {thisWeek.length > 0 && (
            <section>
              <Label>This week</Label>
              <ul className="mt-2">{thisWeek.map((c) => <ConcertRow key={c.id} concert={c} />)}</ul>
            </section>
          )}
        </div>
      )}

      {res && (
        <div className="mt-8 space-y-9" aria-live="polite">
          <section>
            <Label>Works · {res.works.length}</Label>
            {res.works.length ? (
              <ul className="mt-2">
                {res.works.map(({ work, concertId, count }) => (
                  <li key={work.slug} className="border-t border-line">
                    <Link href={`/concerts/${encodeURIComponent(concertId)}`} onClick={() => remember(term)} className="flex items-center justify-between gap-3 py-3.5">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-bold"><Hl text={work.title_ko} q={term} /></span>
                        <span className="block truncate text-[12px] text-mute">{work.composer_ko}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-mute">{count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-[13px] text-mute">일치하는 곡이 없어요.</p>}
          </section>
          <section>
            <Label>Concerts · {res.concerts.length}</Label>
            {res.concerts.length ? (
              <ul className="mt-2" onClick={() => remember(term)}>{res.concerts.slice(0, 12).map((c) => <ConcertRow key={c.id} concert={c} titleNode={<Hl text={c.title} q={term} />} />)}</ul>
            ) : <p className="mt-2 text-[13px] text-mute">일치하는 공연이 없어요.</p>}
          </section>
          <section>
            <Label>Composers · {res.composers.length}</Label>
            {res.composers.length ? (
              <ul className="mt-2">
                {res.composers.map((c) => (
                  <li key={c.slug} className="border-t border-line">
                    <Link href={`/composers/${c.slug}`} onClick={() => remember(term)} className="flex items-baseline gap-3 py-3">
                      <span className="font-display text-[30px] italic tracking-[-0.03em]"><Hl text={c.name_en} q={term} /></span>
                      <span className="text-[12px] text-mute"><Hl text={c.name_ko} q={term} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-2 text-[13px] text-mute">일치하는 작곡가가 없어요.</p>}
          </section>
        </div>
      )}
    </div>
  );
}
