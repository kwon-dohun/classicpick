"use client";

import { useMemo, useState } from "react";
import { ConcertCard } from "@/components/ConcertCard";
import { FilterBar } from "@/components/FilterBar";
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
  sortByEffectiveDate,
  SCOPE_LABEL,
  scopeCounts as countByScope,
  type Filters,
  type Scope,
} from "@/lib/filter";
import { useCatalog } from "@/lib/useCatalog";

export function HomeFeed() {
  const { catalog, loading, error } = useCatalog();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  const derived = useMemo(() => {
    if (!catalog) return null;
    const haystacks = new Map(catalog.concerts.map((c) => [c.id, buildHaystack(c)]));
    return { haystacks };
  }, [catalog]);

  // 월·공연장·악기 선택지는 지금 고른 범위(주요 콘서트홀 / 서울·수도권 / 전국) 안의 실제 데이터에서만 만든다
  const options = useMemo(() => {
    if (!catalog) return null;
    const scoped = catalog.concerts.filter((c) => inScope(c, filters.scope));
    return {
      months: availableMonths(scoped),
      venues: availableVenues(catalog.concerts, filters.scope),
    };
  }, [catalog, filters.scope]);

  const counts = useMemo(
    () => (catalog && derived ? countByScope(catalog.concerts, filters, derived.haystacks) : { major: 0, metro: 0, all: 0 }),
    [catalog, derived, filters],
  );

  const kinds = useMemo(
    () => (catalog && derived ? countByKind(catalog.concerts.filter((c) => inScope(c, filters.scope)), filters, derived.haystacks) : null),
    [catalog, derived, filters],
  );

  const change = (next: Filters) => setFilters(catalog ? sanitizeFilters(next, catalog.concerts) : next);
  const widen = (scope: Scope) => change({ ...filters, scope });

  const results = useMemo(
    () => (catalog && derived ? sortByEffectiveDate(filterConcerts(catalog.concerts, filters, derived.haystacks)) : []),
    [catalog, derived, filters],
  );

  return (
    <div className="mx-auto max-w-5xl px-4 pb-[calc(var(--player-h,0px)+2.5rem)]">
      <section className="relative pb-6 pt-8 sm:pt-12">
        <p className="animate-rise text-[11px] font-bold tracking-[0.32em] text-brass-deep">국내 클래식 공연 · 예매처 링크 한눈에</p>
        <h1 className="animate-rise mt-3 font-display text-[30px] font-bold leading-[1.25] tracking-tight text-ink [animation-delay:60ms] sm:text-[40px]">
          듣고 나서 고르는
          <br />
          <span className="text-velvet">클래식 공연</span>
        </h1>
        <p className="animate-rise mt-3 max-w-md text-[15px] leading-relaxed text-mute [animation-delay:120ms]">
          어렵게 느껴지던 프로그램도, 가장 좋은 한 소절부터 먼저 들어보면 훨씬 가까워져요.
          마음에 드는 공연은 각 예매처 링크로 바로 이동해요.
        </p>
      </section>

      <FilterBar
        filters={filters}
        onChange={change}
        months={options?.months ?? []}
        venues={options?.venues ?? []}
        kindCounts={kinds ?? { orchestra: 0, recital: 0, vocal: 0, crossover: 0, family: 0, etc: 0 }}
        resultCount={results.length}
        scopeCounts={counts}
      />

      <div className="mt-5">
        {loading && <LoadingCards />}
        {error && <LoadError message={error} />}
        {catalog && results.length === 0 && (
          <EmptyState title="조건에 맞는 공연이 없어요">
            검색어나 필터를 바꿔 보세요. 작곡가 이름(예: 브람스)이나 곡명으로도 찾을 수 있어요.
            {filters.scope !== "all" && counts.all > 0 && (
              <span className="mt-3 flex flex-wrap justify-center gap-2">
                {(filters.scope === "major" && counts.metro > 0 ? (["metro", "all"] as Scope[]) : (["all"] as Scope[])).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => widen(s)}
                    data-testid={`widen-${s}`}
                    className="inline-flex h-9 items-center rounded-full border border-velvet/30 bg-paper px-4 text-[13px] font-semibold text-velvet hover:bg-rose"
                  >
                    {SCOPE_LABEL[s]}에서 {counts[s]}건 보기
                  </button>
                ))}
              </span>
            )}
          </EmptyState>
        )}
        {catalog && results.length > 0 && (
          <div className="grid items-start gap-4 md:grid-cols-2">
            {results.map((c, i) => (
              <ConcertCard key={c.id} concert={c} index={i} />
            ))}
          </div>
        )}
        {catalog && <DataSourceNote catalog={catalog} />}
      </div>
    </div>
  );
}
