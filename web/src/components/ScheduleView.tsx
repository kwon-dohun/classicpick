"use client";

import { useMemo, useState } from "react";
import { ConcertRow } from "@/components/ConcertRow";
import { Detail } from "@/components/ConcertDetail";
import { DataSourceNote, EmptyState, LoadError, LoadingCards } from "@/components/StateViews";
import { upcoming } from "@/lib/composerView";
import { inScope, SCOPE_LABEL, SCOPE_ORDER, DEFAULT_SCOPE, effectiveMonthKey, type Scope } from "@/lib/filter";
import { MONTH_EN } from "@/lib/format";
import { useCatalog } from "@/lib/useCatalog";

const MONTH_FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function ScheduleView() {
  const { catalog, loading, error } = useCatalog();
  const [scope, setScope] = useState<Scope>(DEFAULT_SCOPE);
  const months = useMemo(() => {
    const m = new Map<string, NonNullable<typeof catalog>["concerts"]>();
    for (const c of upcoming((catalog?.concerts ?? []).filter((x) => inScope(x, scope)))) {
      const k = effectiveMonthKey(c);
      (m.get(k) ?? m.set(k, []).get(k)!).push(c);
    }
    return [...m.entries()];
  }, [catalog, scope]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [sel, setSel] = useState<string | null>(null);
  const flat = months.flatMap(([, l]) => l);
  const selected = flat.find((c) => c.id === sel) ?? flat[0] ?? null;

  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-5 lg:max-w-[1100px] lg:px-10 lg:pt-10">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[26px]">일정</h1>
        <div className="flex gap-1.5" role="group" aria-label="공연 범위">
          {SCOPE_ORDER.map((s) => (
            <button key={s} type="button" onClick={() => setScope(s)} aria-pressed={scope === s} className={`press h-11 rounded-full px-4 text-[13px] font-bold ${scope === s ? "bg-ink text-white" : "border border-line text-mute"}`}>
              {SCOPE_LABEL[s]}
            </button>
          ))}
        </div>
      </div>
      <div className="lg:grid lg:grid-cols-[456px_minmax(0,1fr)] lg:gap-12">
      <div>
      {loading && <div className="mt-8"><LoadingCards /></div>}
      {error && <div className="mt-8"><LoadError message={error} /></div>}
      {catalog && months.length === 0 && <div className="mt-8"><EmptyState title="이 범위에 예정된 공연이 없어요">범위를 넓혀 보세요.</EmptyState></div>}
      {months.map(([key, list], mi) => {
        const month = Number(key.split(".")[1]);
        const expanded = open[key] ?? mi === 0;
        return (
          <section key={key} className="mt-9">
            {expanded ? (
              <>
                <h2 className="font-display text-[72px] leading-none tracking-[-0.03em]">{MONTH_FULL[month - 1]}</h2>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{list.length} concerts</p>
                <ul className="mt-4">{list.map((c, i) => <ConcertRow key={c.id} concert={c} big={mi === 0 && i === 0} onSelect={() => setSel(c.id)} selected={selected?.id === c.id} />)}</ul>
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
        <aside className="no-scrollbar sticky top-8 mt-4 hidden max-h-[calc(100dvh-4rem)] self-start overflow-y-auto rounded-[32px] bg-[#EAE4FF] p-8 lg:block" aria-label="선택한 공연">
          <Detail key={selected.id} concert={selected} embedded />
        </aside>
      )}
      </div>
    </div>
  );
}
