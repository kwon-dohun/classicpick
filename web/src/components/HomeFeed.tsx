"use client";

import { LayoutGrid, LayoutList } from "lucide-react";
import { useMemo, useState } from "react";
import { ConcertList } from "@/components/ConcertList";
import { ConcertMasonry } from "@/components/ConcertMasonry";
import { FilterChips } from "@/components/FilterChips";
import { DataSourceNote, EmptyState, LoadError, LoadingCards } from "@/components/StateViews";
import {
  availableMonths,
  availableVenues,
  buildHaystack,
  EMPTY_FILTERS,
  filterConcerts,
  inScope,
  kindCounts as countByKind,
  sanitizeFilters,
  scopeCounts as countByScope,
  sortByEffectiveDate,
  type Filters,
} from "@/lib/filter";
import { useCatalog } from "@/lib/useCatalog";

type Mode = "poster" | "list";

function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const item = (m: Mode, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => onChange(m)}
      aria-pressed={mode === m}
      className={`press flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold ${
        mode === m ? "bg-ink text-ivory" : "text-mute"
      }`}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div className="flex rounded-full border border-line p-0.5" role="group" aria-label="보기 방식">
      {item("poster", "포스터", <LayoutGrid className="h-3.5 w-3.5" aria-hidden />)}
      {item("list", "목록", <LayoutList className="h-3.5 w-3.5" aria-hidden />)}
    </div>
  );
}

export function HomeFeed() {
  const { catalog, loading, error } = useCatalog();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [mode, setMode] = useState<Mode>("poster");

  const derived = useMemo(() => (catalog ? { haystacks: new Map(catalog.concerts.map((c) => [c.id, buildHaystack(c)])) } : null), [catalog]);

  const options = useMemo(() => {
    if (!catalog) return null;
    const scoped = catalog.concerts.filter((c) => inScope(c, filters.scope));
    return { months: availableMonths(scoped), venues: availableVenues(catalog.concerts, filters.scope) };
  }, [catalog, filters.scope]);

  const scopes = useMemo(
    () => (catalog && derived ? countByScope(catalog.concerts, filters, derived.haystacks) : { major: 0, metro: 0, all: 0 }),
    [catalog, derived, filters],
  );
  const kinds = useMemo(
    () =>
      catalog && derived
        ? countByKind(catalog.concerts.filter((c) => inScope(c, filters.scope)), filters, derived.haystacks)
        : { orchestra: 0, recital: 0, vocal: 0, crossover: 0, family: 0, etc: 0 },
    [catalog, derived, filters],
  );
  const results = useMemo(
    () => (catalog && derived ? sortByEffectiveDate(filterConcerts(catalog.concerts, filters, derived.haystacks)) : []),
    [catalog, derived, filters],
  );

  const change = (next: Filters) => setFilters(catalog ? sanitizeFilters(next, catalog.concerts) : next);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-14">
      <section className="pb-6 pt-9 sm:pt-14">
        <p className="animate-rise text-[12px] font-semibold uppercase tracking-[0.22em] text-velvet">Now showing</p>
        <h1 className="animate-rise mt-3 break-keep font-display text-[34px] font-medium leading-[1.2] tracking-tight text-ink [animation-delay:60ms] sm:text-[52px]">
          오늘 밤,
          <br />
          어떤 연주를 만날까요
        </h1>
      </section>

      <div className="sticky top-14 z-20 -mx-4 space-y-2.5 bg-ivory/90 px-4 pb-3 pt-2 backdrop-blur-xl">
        <FilterChips
          filters={filters}
          onChange={change}
          months={options?.months ?? []}
          venues={options?.venues ?? []}
          kindCounts={kinds}
          scopeCounts={scopes}
          resultCount={results.length}
          tone="light"
        />
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-semibold tabular-nums text-mute" aria-live="polite">
            공연 {results.length}개
          </p>
          <ModeToggle mode={mode} onChange={setMode} />
        </div>
      </div>

      <div className="mt-5">
        {loading && <LoadingCards />}
        {error && <LoadError message={error} />}
        {catalog && results.length === 0 && (
          <EmptyState title="조건에 맞는 공연이 없어요">필터를 바꾸거나 범위를 넓혀 보세요.</EmptyState>
        )}
        {catalog && results.length > 0 && (mode === "poster" ? <ConcertMasonry concerts={results} /> : <div className="mx-auto max-w-2xl"><ConcertList concerts={results} /></div>)}
        {catalog && <DataSourceNote catalog={catalog} />}
      </div>
    </div>
  );
}
