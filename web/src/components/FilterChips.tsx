"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useState } from "react";
import { OptionRow, Sheet } from "@/components/Sheet";
import { venueShort } from "@/lib/format";
import {
  EMPTY_FILTERS,
  isFiltered,
  KIND_LABEL,
  KIND_ORDER,
  SCOPE_LABEL,
  SCOPE_ORDER,
  WHEN_LABEL,
  WHEN_ORDER,
  type Filters,
  type Kind,
  type Scope,
} from "@/lib/filter";

type Which = "scope" | "when" | "venue" | "kind" | "search";

interface Props {
  filters: Filters;
  onChange: (next: Filters) => void;
  months: string[];
  venues: { venue: string; count: number }[];
  kindCounts: Record<Kind, number>;
  scopeCounts: Record<Scope, number>;
  resultCount: number;
  /** 범위 칩을 따로 보여 주는 화면에서는 숨긴다 */
  hideScope?: boolean;
  /** 곡 하이라이트가 있는 공연만 보기 (주면 칩이 생긴다) */
  listenOnly?: boolean;
  onListenOnly?: (on: boolean) => void;
  /** dark = 포스터 피드 위(유리 질감), light = 목록 */
  tone?: "dark" | "light";
}

function Chip({ active, tone, onClick, children, label }: { active: boolean; tone: "dark" | "light"; onClick: () => void; children: React.ReactNode; label?: string }) {
  const base = "press inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-3.5 text-[14px] font-semibold";
  const look =
    tone === "dark"
      ? active
        ? "bg-white text-ink"
        : "bg-white/15 text-white backdrop-blur-md"
      : active
        ? "bg-ink text-ivory"
        : "bg-transparent text-ink ring-1 ring-line";
  return (
    <button type="button" onClick={onClick} aria-label={label} className={`${base} ${look}`}>
      {children}
    </button>
  );
}

export function FilterChips({ filters, onChange, months, venues, kindCounts, scopeCounts, resultCount, hideScope, listenOnly, onListenOnly, tone = "light" }: Props) {
  const [open, setOpen] = useState<Which | null>(null);
  const close = () => setOpen(null);
  const set = (patch: Partial<Filters>) => {
    onChange({ ...filters, ...patch });
    close();
  };
  const caret = <ChevronDown className="h-3.5 w-3.5 opacity-60" aria-hidden />;

  return (
    <>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="공연 필터">
        {!hideScope && (
          <Chip tone={tone} active={filters.scope !== "major"} onClick={() => setOpen("scope")}>
            {SCOPE_LABEL[filters.scope]}
            {caret}
          </Chip>
        )}
        {onListenOnly && (
          <Chip tone={tone} active={Boolean(listenOnly)} onClick={() => onListenOnly(!listenOnly)}>
            ▶ 들어볼 수 있는 공연
          </Chip>
        )}
        <Chip tone={tone} active={Boolean(filters.when || filters.month)} onClick={() => setOpen("when")}>
          {filters.when ? WHEN_LABEL[filters.when] : (filters.month ?? "날짜")}
          {caret}
        </Chip>
        <Chip tone={tone} active={Boolean(filters.venue)} onClick={() => setOpen("venue")}>
          {filters.venue ? venueShort(filters.venue) : "공연장"}
          {caret}
        </Chip>
        <Chip tone={tone} active={Boolean(filters.kind)} onClick={() => setOpen("kind")}>
          {filters.kind ? KIND_LABEL[filters.kind] : "유형"}
          {caret}
        </Chip>
        <Chip tone={tone} active={Boolean(filters.query.trim())} onClick={() => setOpen("search")} label="공연 검색">
          <Search className="h-4 w-4" aria-hidden />
          {filters.query.trim() && <span className="max-w-[88px] truncate">{filters.query.trim()}</span>}
        </Chip>
        {(isFiltered(filters) || listenOnly) && (
          <Chip tone={tone} active={false} onClick={() => { onChange({ ...EMPTY_FILTERS, scope: filters.scope }); onListenOnly?.(false); }} label="필터 초기화">
            <X className="h-4 w-4" aria-hidden /> 초기화
          </Chip>
        )}
      </div>

      <Sheet open={open === "scope"} title="어디 공연을 볼까요" onClose={close}>
        {SCOPE_ORDER.map((s) => (
          <OptionRow key={s} label={SCOPE_LABEL[s]} count={scopeCounts[s]} selected={filters.scope === s} onClick={() => set({ scope: s })} />
        ))}
      </Sheet>

      <Sheet open={open === "when"} title="언제 갈까요" onClose={close}>
        <OptionRow label="전체" selected={!filters.when && !filters.month} onClick={() => set({ when: null, month: null })} />
        {WHEN_ORDER.map((w) => (
          <OptionRow key={w} label={WHEN_LABEL[w]} selected={filters.when === w} onClick={() => set({ when: w, month: null })} />
        ))}
        {months.map((m) => (
          <OptionRow key={m} label={m.replace(".", "년 ") + "월"} selected={filters.month === m} onClick={() => set({ month: m, when: null })} />
        ))}
      </Sheet>

      <Sheet open={open === "venue"} title="공연장" onClose={close}>
        <OptionRow label="전체" selected={!filters.venue} onClick={() => set({ venue: null })} />
        {venues.map(({ venue, count }) => (
          <OptionRow key={venue} label={venue} count={count} selected={filters.venue === venue} onClick={() => set({ venue })} />
        ))}
      </Sheet>

      <Sheet open={open === "kind"} title="어떤 공연이 좋아요" onClose={close}>
        <OptionRow label="전체" selected={!filters.kind} onClick={() => set({ kind: null })} />
        {KIND_ORDER.filter((k) => kindCounts[k] > 0 || filters.kind === k).map((k) => (
          <OptionRow key={k} label={KIND_LABEL[k]} count={kindCounts[k]} selected={filters.kind === k} onClick={() => set({ kind: k })} />
        ))}
      </Sheet>

      <Sheet open={open === "search"} title="공연 검색" onClose={close}>
        <div className="px-2 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-faint" aria-hidden />
            <input
              type="search"
              autoFocus
              value={filters.query}
              onChange={(e) => onChange({ ...filters, query: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && close()}
              placeholder="공연명 · 작곡가 · 곡명 · 연주자"
              aria-label="공연 검색"
              enterKeyHint="search"
              className="h-14 w-full rounded-2xl bg-ivory pl-12 pr-4 text-[16px] text-ink outline-none transition placeholder:text-faint focus:ring-2 focus:ring-velvet/40"
            />
          </div>
          <button type="button" onClick={close} className="press mt-3 h-14 w-full rounded-2xl bg-velvet text-[16px] font-bold text-white">
            공연 {resultCount}개 보기
          </button>
        </div>
      </Sheet>
    </>
  );
}
