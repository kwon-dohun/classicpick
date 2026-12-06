"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Detail } from "@/components/ConcertDetail";
import { ConcertRow } from "@/components/ConcertRow";
import { ScheduleFilterPanel } from "@/components/ScheduleFilterPanel";
import { DataSourceNote, EmptyState, LoadError, LoadingCards } from "@/components/StateViews";
import { upcoming } from "@/lib/composerView";
import { buildHaystack, effectiveMonthKey, inScope, kindOf, KIND_LABEL, SCOPE_LABEL, SCOPE_ORDER } from "@/lib/filter";
import { MONTH_EN, venueShort } from "@/lib/format";
import { PRICE_LABEL } from "@/lib/price";
import { activeCount, byPriceAsc, EMPTY_SF, matches, PART_LABEL, presetRange, PRESET_LABEL, SORT_LABEL, type Preset, type SF, type Sort } from "@/lib/scheduleFilter";
import { useCatalog } from "@/lib/useCatalog";
import type { Concert } from "@/types/domain";

const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const STORE = "classicpick:schedule-filters:v1";
const PAGE = 40;

/** 유형 · 공연장 · 지역 (유형을 모르면 생략) */
function rowSub(c: Concert): string {
  const k = kindOf(c);
  return [k === "etc" ? null : KIND_LABEL[k], venueShort(c.venue), c.region].filter(Boolean).join(" · ");
}

const shortDate = (s: string) => s.slice(5).replace("-", ".");

export function ScheduleView() {
  const { catalog, loading, error } = useCatalog();
  const [f, setF] = useState<SF>(EMPTY_SF);
  const [sort, setSort] = useState<Sort>("date");
  const [panel, setPanel] = useState(false);
  const [limit, setLimit] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [sel, setSel] = useState<string | null>(null);

  // 공연 상세에 다녀와도 필터가 유지되도록 탭 세션에 보관
  useEffect(() => {
    try {
      const s = sessionStorage.getItem(STORE);
      if (s) setF({ ...EMPTY_SF, ...JSON.parse(s) });
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(f));
    } catch {}
  }, [f]);

  const all = useMemo(() => upcoming(catalog?.concerts ?? []), [catalog]);
  const hay = useMemo(() => new Map(all.map((c) => [c.id, buildHaystack(c)])), [all]);
  const scoped = useMemo(() => all.filter((c) => inScope(c, f.scope)), [all, f.scope]);
  const months = useMemo(() => {
    const m = new Map<string, Concert[]>();
    if (sort === "priceAsc") return [["price", all.filter((c) => matches(c, f, hay)).sort(byPriceAsc)] as [string, Concert[]]];
    for (const c of all) {
      if (!matches(c, f, hay)) continue;
      const k = effectiveMonthKey(c);
      (m.get(k) ?? m.set(k, []).get(k)!).push(c);
    }
    return [...m.entries()];
  }, [all, f, hay, sort]);
  const flat = months.flatMap(([, l]) => l);
  const selected = flat.find((c) => c.id === sel) ?? flat[0] ?? null;
  const n = activeCount(f);
  const preset = (p: Preset) => {
    const [a, b] = presetRange(p);
    return f.from === a && f.to === b;
  };

  const tags: { key: string; label: string; clear: () => void }[] = [
    ...(f.from || f.to ? [{ key: "date", label: `${f.from ? shortDate(f.from) : "처음"} ~ ${f.to ? shortDate(f.to) : "끝"}`, clear: () => setF({ ...f, from: null, to: null }) }] : []),
    ...f.kinds.map((k) => ({ key: `k${k}`, label: KIND_LABEL[k], clear: () => setF({ ...f, kinds: f.kinds.filter((x) => x !== k) }) })),
    ...f.regions.map((r) => ({ key: `r${r}`, label: r, clear: () => setF({ ...f, regions: f.regions.filter((x) => x !== r) }) })),
    ...f.venues.map((v) => ({ key: `v${v}`, label: venueShort(v), clear: () => setF({ ...f, venues: f.venues.filter((x) => x !== v) }) })),
    ...(f.price ? [{ key: "price", label: PRICE_LABEL[f.price], clear: () => setF({ ...f, price: null }) }] : []),
    ...(f.part ? [{ key: "part", label: PART_LABEL[f.part], clear: () => setF({ ...f, part: null }) }] : []),
  ];

  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-5 xl:max-w-[1100px] lg:px-10 lg:pt-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[26px]">일정</h1>
        <div className="flex gap-1.5" role="group" aria-label="공연 범위">
          {SCOPE_ORDER.map((s) => (
            <button key={s} type="button" onClick={() => setF({ ...f, scope: s })} aria-pressed={f.scope === s} className={`press h-11 rounded-full px-4 text-[13px] font-bold ${f.scope === s ? "bg-ink text-white" : "border border-line text-mute"}`}>
              {SCOPE_LABEL[s]}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">공연명 · 작곡가 · 곡명 · 연주자 검색</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" aria-hidden />
          <input type="search" value={f.query} onChange={(e) => setF({ ...f, query: e.target.value })} placeholder="공연명 · 작곡가 · 곡명 · 연주자" className="h-11 w-full rounded-full border border-line bg-white/70 pl-11 pr-4 text-[14px] outline-none focus:border-ink" />
        </label>
        <button type="button" onClick={() => setPanel(true)} className="press relative flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-[14px] font-bold text-white">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> 필터
          {n > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-lime px-1 text-[11px] font-bold text-ink">{n}</span>}
        </button>
      </div>

      <div className="no-scrollbar -mx-5 mt-3 flex items-center gap-2 overflow-x-auto px-5">
        {(["today", "weekend", "week"] as const).map((p) => (
          <button key={p} type="button" aria-pressed={preset(p)} onClick={() => setF(preset(p) ? { ...f, from: null, to: null } : { ...f, from: presetRange(p)[0], to: presetRange(p)[1] })} className={`press h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold ${preset(p) ? "bg-ink text-white" : "ring-1 ring-line text-ink"}`}>
            {PRESET_LABEL[p]}
          </button>
        ))}
        {tags.filter((t) => !(t.key === "date" && ((["today", "weekend", "week"] as const).some(preset)))).map((t) => (
          <button key={t.key} type="button" onClick={t.clear} aria-label={`${t.label} 조건 해제`} className="press flex h-9 shrink-0 items-center gap-1 rounded-full bg-lime/60 pl-3.5 pr-2.5 text-[13px] font-semibold text-ink">
            {t.label} <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        ))}
        {(n > 0 || f.query) && (
          <button type="button" onClick={() => setF({ ...EMPTY_SF, scope: f.scope })} className="press h-9 shrink-0 px-2 text-[13px] font-bold text-velvet">모두 지우기</button>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">공연 {flat.length}개</p>
        <label className="flex items-center gap-1.5 text-[13px] text-mute">
          정렬
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-full border border-line bg-white/70 px-3 text-[13px] font-semibold text-ink">
            {(Object.keys(SORT_LABEL) as Sort[]).map((k) => <option key={k} value={k}>{SORT_LABEL[k]}</option>)}
          </select>
        </label>
      </div>

      <div className="xl:grid xl:grid-cols-[456px_minmax(0,1fr)] xl:gap-12">
      <div>
      {loading && <div className="mt-8"><LoadingCards /></div>}
      {error && <div className="mt-8"><LoadError message={error} /></div>}
      {catalog && months.length === 0 && (
        <div className="mt-8">
          <EmptyState title="조건에 맞는 공연이 없어요">
            {n || f.query ? <button type="button" onClick={() => setF({ ...EMPTY_SF, scope: f.scope })} className="font-bold text-velvet">필터 모두 지우기</button> : "범위를 넓혀 보세요."}
          </EmptyState>
        </div>
      )}
      {months.map(([key, list], mi) => {
        const byPrice = key === "price";
        const month = Number(key.split(".")[1]);
        const expanded = byPrice || (open[key] ?? mi === 0);
        const shown = list.slice(0, limit[key] ?? PAGE);
        return (
          <section key={key} className="mt-9">
            {expanded ? (
              <>
                <h2 className="font-display text-[72px] leading-none tracking-[-0.03em]">{byPrice ? "By price" : MONTH_FULL[month - 1]}</h2>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{list.length} concerts</p>
                <ul className="mt-4">
                  {shown.map((c) => (
                    <ConcertRow key={c.id} concert={c} poster sub={rowSub(c)} onSelect={() => setSel(c.id)} selected={selected?.id === c.id} />
                  ))}
                </ul>
                {shown.length < list.length && (
                  <button type="button" onClick={() => setLimit({ ...limit, [key]: (limit[key] ?? PAGE) + PAGE })} className="press mt-2 h-12 w-full rounded-full ring-1 ring-line text-[14px] font-bold">
                    {list.length - shown.length}개 더 보기
                  </button>
                )}
              </>
            ) : (
              <button type="button" onClick={() => setOpen({ ...open, [key]: true })} className="press w-full border-t border-line py-4 text-left font-mono text-[11px] uppercase tracking-[0.16em] text-mute">
                ▼ {MONTH_EN[month - 1]} · {list.length}
              </button>
            )}
          </section>
        );
      })}
      {catalog && <DataSourceNote catalog={catalog} />}
      </div>
      {selected && (
        <aside className="no-scrollbar sticky top-8 mt-4 hidden max-h-[calc(100dvh-4rem)] self-start overflow-y-auto rounded-[32px] bg-[#EAE4FF] p-8 xl:block" aria-label="선택한 공연">
          <Detail key={selected.id} concert={selected} embedded />
        </aside>
      )}
      </div>

      <ScheduleFilterPanel open={panel} onClose={() => setPanel(false)} f={f} onChange={setF} scoped={scoped} hay={hay} resultCount={flat.length} />
    </div>
  );
}
