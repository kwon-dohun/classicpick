"use client";

import { LayoutList, GalleryVertical } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ConcertList } from "@/components/ConcertList";
import { ConcertSlide } from "@/components/ConcertSlide";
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

type Mode = "feed" | "list";

function ModeToggle({ mode, onChange, tone }: { mode: Mode; onChange: (m: Mode) => void; tone: "dark" | "light" }) {
  const item = (m: Mode, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => onChange(m)}
      aria-pressed={mode === m}
      className={`press flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold ${
        mode === m ? (tone === "dark" ? "bg-white text-ink" : "bg-ink text-white") : tone === "dark" ? "text-white/80" : "text-mute"
      }`}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div className={`flex rounded-full p-0.5 ${tone === "dark" ? "bg-white/15 backdrop-blur-md" : "bg-sand"}`} role="group" aria-label="보기 방식">
      {item("feed", "포스터", <GalleryVertical className="h-3.5 w-3.5" aria-hidden />)}
      {item("list", "목록", <LayoutList className="h-3.5 w-3.5" aria-hidden />)}
    </div>
  );
}

export function HomeFeed() {
  const { catalog, loading, error } = useCatalog();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [mode, setMode] = useState<Mode>("feed");
  const [active, setActive] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  // 넓은 화면은 목록이 기본
  useEffect(() => {
    if (window.matchMedia("(min-width: 768px)").matches) setMode("list");
  }, []);

  // 피드일 때는 헤더·하단 탭을 어두운 배경에 맞게 바꾼다 (globals.css 의 [data-immersive])
  useEffect(() => {
    const root = document.documentElement;
    if (mode === "feed") root.setAttribute("data-immersive", "");
    return () => root.removeAttribute("data-immersive");
  }, [mode]);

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

  const change = (next: Filters) => {
    setFilters(catalog ? sanitizeFilters(next, catalog.concerts) : next);
    setActive(0);
    scroller.current?.scrollTo({ top: 0 });
  };

  // 지금 화면에 꽉 찬 슬라이드를 추적: 등장 모션을 켜고, 가까운 슬라이드만 그린다
  useEffect(() => {
    const root = scroller.current;
    if (mode !== "feed" || !root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement;
          el.dataset.active = e.isIntersecting ? "true" : "false";
          if (e.isIntersecting) setActive(Number(el.dataset.index));
        }
      },
      { root, threshold: 0.6 },
    );
    root.querySelectorAll("[data-slide]").forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [mode, results, active]);

  const chips = (tone: "dark" | "light") => (
    <FilterChips
      filters={filters}
      onChange={change}
      months={options?.months ?? []}
      venues={options?.venues ?? []}
      kindCounts={kinds}
      scopeCounts={scopes}
      resultCount={results.length}
      tone={tone}
    />
  );

  if (mode === "feed") {
    return (
      <div className="fixed inset-0 z-30 bg-stage">
        <div ref={scroller} className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto overscroll-contain" data-feed>
          {loading && <div className="flex h-full items-center justify-center text-white/60">공연을 불러오고 있어요</div>}
          {error && <div className="px-6 pt-40"><LoadError message={error} /></div>}
          {catalog && results.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center px-8 text-center text-white">
              <p className="text-[20px] font-extrabold">조건에 맞는 공연이 없어요</p>
              <p className="mt-2 text-[14px] text-white/70">필터를 바꾸거나 범위를 넓혀 보세요.</p>
            </div>
          )}
          {results.map((c, i) => (
            <ConcertSlide key={c.id} concert={c} index={i} near={Math.abs(i - active) <= 2} />
          ))}
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-[60px] z-10 space-y-2.5 px-4 pt-1">
          <div className="pointer-events-auto">{chips("dark")}</div>
          <div className="pointer-events-auto flex items-center justify-between">
            <p className="text-[13px] font-semibold tabular-nums text-white/80" aria-live="polite">
              {results.length > 0 ? `${Math.min(active + 1, results.length)} / ${results.length}` : "0개"}
            </p>
            <ModeToggle mode={mode} onChange={setMode} tone="dark" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-10">
      <section className="pb-5 pt-8 sm:pt-12">
        <h1 className="animate-rise text-[32px] font-extrabold leading-[1.22] tracking-tight text-ink sm:text-[40px]">
          어떤 공연
          <br />
          보러 갈까요?
        </h1>
      </section>

      <div className="sticky top-14 z-20 -mx-4 space-y-2.5 bg-ivory/85 px-4 pb-3 pt-2 backdrop-blur-xl">
        {chips("light")}
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-semibold tabular-nums text-mute" aria-live="polite">
            공연 {results.length}개
          </p>
          <ModeToggle mode={mode} onChange={setMode} tone="light" />
        </div>
      </div>

      <div className="mt-3">
        {loading && <LoadingCards />}
        {error && <LoadError message={error} />}
        {catalog && results.length === 0 && (
          <EmptyState title="조건에 맞는 공연이 없어요">필터를 바꾸거나 범위를 넓혀 보세요.</EmptyState>
        )}
        {catalog && results.length > 0 && <ConcertList concerts={results} />}
        {catalog && <DataSourceNote catalog={catalog} />}
      </div>
    </div>
  );
}
