"use client";

import { Search, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { CATEGORY_LABEL, CATEGORY_ORDER, instrumentLabel } from "@/lib/format";
import { EMPTY_FILTERS, isFiltered, SCOPE_LABEL, SCOPE_ORDER, type Filters, type Scope } from "@/lib/filter";
import type { Category, Instrument } from "@/types/domain";

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-9 shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition active:scale-95 ${
        active ? "border-velvet bg-velvet text-ivory" : "border-line bg-paper text-ink/80 hover:border-velvet/40"
      }`}
    >
      {children}
    </button>
  );
}

function Row({ label, children, wrap = false }: { label: string; children: ReactNode; wrap?: boolean }) {
  return (
    <div role="group" aria-label={label} className={`flex gap-2 ${wrap ? "items-start" : "items-center"}`}>
      <span className={`w-9 shrink-0 text-[11px] font-bold tracking-wider text-brass-deep ${wrap ? "pt-2.5" : ""}`}>{label}</span>
      <div className={wrap ? "flex flex-1 flex-wrap gap-1.5" : "no-scrollbar -mr-4 flex flex-1 gap-1.5 overflow-x-auto pr-4"}>{children}</div>
    </div>
  );
}

/** 공연장 칩이 이 개수보다 많으면 접어서 보여준다 */
const VENUE_COLLAPSED = 8;

function ScopeTabs({ scope, counts, onSelect }: { scope: Scope; counts: Record<Scope, number>; onSelect: (s: Scope) => void }) {
  return (
    <div role="group" aria-label="공연 범위" className="grid grid-cols-3 gap-1 rounded-full border border-line bg-sand/60 p-1">
      {SCOPE_ORDER.map((s) => {
        const active = scope === s;
        return (
          <button
            key={s}
            type="button"
            onClick={() => onSelect(s)}
            aria-pressed={active}
            data-testid={`scope-${s}`}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-semibold transition active:scale-[0.98] ${
              active ? "bg-velvet text-ivory shadow-[0_6px_16px_-8px_rgba(74,17,38,0.9)]" : "text-ink/75 hover:bg-paper"
            }`}
          >
            <span className="truncate">{SCOPE_LABEL[s]}</span>
            <span className={`text-[11px] font-bold tabular-nums ${active ? "text-ivory/80" : "text-mute"}`}>{counts[s]}</span>
          </button>
        );
      })}
    </div>
  );
}

interface Props {
  filters: Filters;
  onChange: (next: Filters) => void;
  months: string[];
  /** 현재 범위에 실제로 있는 공연장 (공연 수 많은 순) */
  venues: { venue: string; count: number }[];
  instruments: Instrument[];
  resultCount: number;
  scopeCounts: Record<Scope, number>;
}

export function FilterBar({ filters, onChange, months, venues, instruments, resultCount, scopeCounts }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const [showAllVenues, setShowAllVenues] = useState(false);
  const collapsible = venues.length > VENUE_COLLAPSED;
  let visibleVenues = showAllVenues || !collapsible ? venues : venues.slice(0, VENUE_COLLAPSED);
  if (filters.venue && !visibleVenues.some((v) => v.venue === filters.venue)) {
    const picked = venues.find((v) => v.venue === filters.venue);
    if (picked) visibleVenues = [...visibleVenues, picked];
  }

  return (
    <section aria-label="공연 필터" className="space-y-3">
      <ScopeTabs scope={filters.scope} counts={scopeCounts} onSelect={(scope) => set({ scope })} />

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-mute" aria-hidden />
        <input
          type="search"
          value={filters.query}
          onChange={(e) => set({ query: e.target.value })}
          placeholder="공연명 · 작곡가 · 곡명 · 연주자 검색"
          aria-label="공연 검색"
          enterKeyHint="search"
          className="h-12 w-full rounded-full border border-line bg-paper pl-11 pr-11 text-[15px] text-ink shadow-[0_8px_24px_-18px_rgba(74,17,38,0.6)] outline-none transition placeholder:text-mute/70 focus:border-velvet focus:ring-4 focus:ring-velvet/10"
        />
        {filters.query && (
          <button
            type="button"
            onClick={() => set({ query: "" })}
            aria-label="검색어 지우기"
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-mute hover:bg-sand"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <Row label="월">
        <Chip active={filters.month === null} onClick={() => set({ month: null })}>
          전체
        </Chip>
        {months.map((m) => (
          <Chip key={m} active={filters.month === m} onClick={() => set({ month: filters.month === m ? null : m })}>
            {m}
          </Chip>
        ))}
      </Row>

      <Row label="공연장" wrap={showAllVenues && collapsible}>
        <Chip active={filters.venue === null} onClick={() => set({ venue: null })}>
          전체
        </Chip>
        {visibleVenues.map(({ venue, count }) => (
          <Chip key={venue} active={filters.venue === venue} onClick={() => set({ venue: filters.venue === venue ? null : venue })}>
            {venue}
            <span className="ml-1 text-[11px] font-bold tabular-nums opacity-60">{count}</span>
          </Chip>
        ))}
        {collapsible && (
          <button
            type="button"
            onClick={() => setShowAllVenues((v) => !v)}
            aria-expanded={showAllVenues}
            data-testid="venue-toggle"
            className="h-9 shrink-0 rounded-full px-3 text-[13px] font-semibold text-velvet hover:bg-rose"
          >
            {showAllVenues ? "접기" : `+${venues.length - VENUE_COLLAPSED}곳 더`}
          </button>
        )}
      </Row>

      <Row label="장르">
        <Chip active={filters.category === null} onClick={() => set({ category: null, instrument: null })}>
          전체
        </Chip>
        {CATEGORY_ORDER.map((c: Category) => (
          <Chip
            key={c}
            active={filters.category === c}
            onClick={() => set({ category: filters.category === c ? null : c, instrument: null })}
          >
            {CATEGORY_LABEL[c]}
          </Chip>
        ))}
      </Row>

      {filters.category === "CONCERTO" && instruments.length > 0 && (
        <div className="animate-rise">
          <Row label="악기">
            <Chip active={filters.instrument === null} onClick={() => set({ instrument: null })}>
              전체
            </Chip>
            {instruments.map((i) => (
              <Chip key={i} active={filters.instrument === i} onClick={() => set({ instrument: filters.instrument === i ? null : i })}>
                {instrumentLabel(i)}
              </Chip>
            ))}
          </Row>
        </div>
      )}

      <div className="flex items-center justify-between pt-1 text-sm">
        <p className="text-mute" aria-live="polite">
          공연 <b className="font-bold tabular-nums text-ink">{resultCount}</b>개
        </p>
        {isFiltered(filters) && (
          <button
            type="button"
            onClick={() => onChange(EMPTY_FILTERS)}
            className="rounded-full px-3 py-1 text-[13px] font-semibold text-velvet hover:bg-rose"
          >
            필터 초기화
          </button>
        )}
      </div>
    </section>
  );
}
