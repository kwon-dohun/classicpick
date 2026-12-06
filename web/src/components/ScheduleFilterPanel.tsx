"use client";

import { useState } from "react";
import { Sheet } from "@/components/Sheet";
import { KIND_LABEL, KIND_ORDER, kindOf } from "@/lib/filter";
import { venueShort } from "@/lib/format";
import { bandOf, PRICE_LABEL, PRICE_ORDER } from "@/lib/price";
import { activeCount, EMPTY_SF, facetCounts, partsOf, PART_LABEL, presetRange, PRESET_LABEL, type Preset, type SF } from "@/lib/scheduleFilter";
import type { Concert } from "@/types/domain";

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={`press inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold ${on ? "bg-ink text-white" : "ring-1 ring-line text-ink"}`}>
      {children}
    </button>
  );
}
const Count = ({ n }: { n: number }) => <span className="text-[12px] font-normal tabular-nums opacity-60">{n}</span>;
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="border-t border-line px-2 py-5 first:border-0">
    <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">{title}</h3>
    <div className="mt-3">{children}</div>
  </section>
);

/** 네이버·인터파크식 필터 시트: 날짜 · 지역 · 공연장 · 유형 · 시간대. 선택지 옆 숫자는 지금 조건에서 남는 공연 수 */
export function ScheduleFilterPanel({ open, onClose, f, onChange, scoped, hay, resultCount }: {
  open: boolean;
  onClose: () => void;
  f: SF;
  onChange: (next: SF) => void;
  /** 범위(scope)가 이미 적용된 예정 공연 */
  scoped: Concert[];
  hay: Map<string, string>;
  resultCount: number;
}) {
  const [vq, setVq] = useState("");
  const [moreVenues, setMoreVenues] = useState(false);
  const set = (patch: Partial<SF>) => onChange({ ...f, ...patch });

  const regionN = facetCounts(scoped, f, hay, "regions", (c) => [c.region ?? "기타"]);
  const regions = [...new Set([...regionN.keys(), ...f.regions])].sort((a, b) => (regionN.get(b) ?? 0) - (regionN.get(a) ?? 0));
  const venueN = facetCounts(scoped, f, hay, "venues", (c) => [c.venue]);
  const venueAll = [...new Set([...venueN.keys(), ...f.venues])].sort((a, b) => (venueN.get(b) ?? 0) - (venueN.get(a) ?? 0));
  const vTerm = vq.trim().toLowerCase();
  const venues = vTerm ? venueAll.filter((v) => v.toLowerCase().includes(vTerm)) : moreVenues ? venueAll : venueAll.slice(0, 10);
  const kindN = facetCounts(scoped, f, hay, "kinds", (c) => [kindOf(c)]);
  const partN = facetCounts(scoped, f, hay, "part", (c) => partsOf(c));
  const priceN = facetCounts(scoped, f, hay, "price", (c) => { const b = bandOf(c.price_info); return b ? [b] : []; });
  const todayRange = (p: Preset) => presetRange(p);

  return (
    <Sheet open={open} title="필터" onClose={onClose}>
      <Section title="날짜">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(PRESET_LABEL) as Preset[]).map((p) => {
            const [a, b] = todayRange(p);
            return <Chip key={p} on={f.from === a && f.to === b} onClick={() => (f.from === a && f.to === b ? set({ from: null, to: null }) : set({ from: a, to: b }))}>{PRESET_LABEL[p]}</Chip>;
          })}
        </div>
        <div className="mt-3 flex items-center gap-2 text-[14px]">
          <input type="date" aria-label="시작일" value={f.from ?? ""} onChange={(e) => set({ from: e.target.value || null })} className="h-11 min-w-0 flex-1 rounded-xl bg-white/70 px-3 ring-1 ring-line" />
          <span aria-hidden>~</span>
          <input type="date" aria-label="종료일" value={f.to ?? ""} min={f.from ?? undefined} onChange={(e) => set({ to: e.target.value || null })} className="h-11 min-w-0 flex-1 rounded-xl bg-white/70 px-3 ring-1 ring-line" />
        </div>
      </Section>

      <Section title="가격">
        <div className="flex flex-wrap gap-2">
          {PRICE_ORDER.map((b) => (
            <Chip key={b} on={f.price === b} onClick={() => set({ price: f.price === b ? null : b })}>{PRICE_LABEL[b]} <Count n={priceN.get(b) ?? 0} /></Chip>
          ))}
        </div>
      </Section>

      <Section title="유형">
        <div className="flex flex-wrap gap-2">
          {KIND_ORDER.filter((k) => (kindN.get(k) ?? 0) > 0 || f.kinds.includes(k)).map((k) => (
            <Chip key={k} on={f.kinds.includes(k)} onClick={() => set({ kinds: toggle(f.kinds, k) })}>{KIND_LABEL[k]} <Count n={kindN.get(k) ?? 0} /></Chip>
          ))}
        </div>
      </Section>

      <Section title="지역">
        <div className="flex flex-wrap gap-2">
          {regions.map((r) => (
            <Chip key={r} on={f.regions.includes(r)} onClick={() => set({ regions: toggle(f.regions, r) })}>{r} <Count n={regionN.get(r) ?? 0} /></Chip>
          ))}
        </div>
      </Section>

      <Section title="공연장">
        <input type="search" value={vq} onChange={(e) => setVq(e.target.value)} placeholder="공연장 이름 검색" aria-label="공연장 검색" className="h-11 w-full rounded-full bg-white/70 px-4 text-[14px] ring-1 ring-line outline-none focus:ring-ink" />
        <div className="mt-3 flex flex-wrap gap-2">
          {venues.map((v) => (
            <Chip key={v} on={f.venues.includes(v)} onClick={() => set({ venues: toggle(f.venues, v) })}>{venueShort(v)} <Count n={venueN.get(v) ?? 0} /></Chip>
          ))}
          {!venues.length && <p className="py-2 text-sm text-mute">맞는 공연장이 없어요.</p>}
        </div>
        {!vTerm && venueAll.length > 10 && (
          <button type="button" onClick={() => setMoreVenues((v) => !v)} className="press mt-2 h-11 text-[13px] font-bold text-velvet">{moreVenues ? "접기" : `공연장 ${venueAll.length - 10}곳 더 보기`}</button>
        )}
      </Section>

      <Section title="시간대">
        <div className="flex flex-wrap gap-2">
          {(["day", "eve"] as const).map((p) => (
            <Chip key={p} on={f.part === p} onClick={() => set({ part: f.part === p ? null : p })}>{PART_LABEL[p]} <Count n={partN.get(p) ?? 0} /></Chip>
          ))}
        </div>
      </Section>

      <div className="sticky bottom-0 -mx-3 flex items-center gap-3 bg-paper px-5 pb-2 pt-3">
        <button type="button" onClick={() => onChange({ ...EMPTY_SF, scope: f.scope, query: f.query })} disabled={!activeCount(f)} className="press h-14 shrink-0 px-3 text-[14px] font-bold text-mute disabled:opacity-40">초기화</button>
        <button type="button" onClick={onClose} className="press h-14 flex-1 rounded-full bg-ink text-[15px] font-bold text-white">공연 {resultCount}개 보기</button>
      </div>
    </Sheet>
  );
}
