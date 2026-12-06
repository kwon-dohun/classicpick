"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isRealPoster, Poster } from "@/components/Poster";
import { Sheet } from "@/components/Sheet";
import { COMPOSERS } from "@/lib/composers";
import { type Show, useArchive } from "@/lib/archive";
import { formatYmd, venueShort } from "@/lib/format";

const FRESH_MS = 20_000;
const FRAMES = [
  { frame: "#1a1233", mat: "#f7f5ff" }, // 잉크 프레임
  { frame: "#ffffff", mat: "#efeaff" }, // 화이트 프레임
  { frame: "#4b2fe0", mat: "#f7f5ff" }, // 벨벳 프레임
] as const;
const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

function Hung({ show, w, ratio, i, fresh, onRatio, onOpen }: { show: Show; w: number; ratio: number; i: number; fresh: boolean; onRatio: (id: string, r: number) => void; onOpen: () => void }) {
  const f = FRAMES[hash(show.id) % FRAMES.length];
  const inner = w - 2 * (6 + 8); // 프레임 6 + 매트 8
  const h = Math.round(inner * ratio); // 높이: 포스터 실제 비율
  const url = isRealPoster(show.poster.posterUrl) ? show.poster.posterUrl : null;
  const d = new Date(show.date);
  const label = `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")} · ${venueShort(show.venue)}`;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${show.title} 열기`}
      style={{ width: w, animationDelay: fresh ? undefined : `${i * 60}ms` }}
      className={`group flex shrink-0 origin-top flex-col items-center ${fresh ? "frame-hang" : "frame-in"}`}
    >
      {/* 못 + 액자 줄 */}
      <svg width={w} height="20" viewBox={`0 0 ${w} 20`} aria-hidden className="shrink-0">
        <polyline points={`${w * 0.22},20 ${w / 2},4 ${w * 0.78},20`} fill="none" stroke="#1a1233" strokeOpacity=".35" strokeWidth="1" />
        <circle cx={w / 2} cy="4" r="3" fill="#6b6490" />
      </svg>
      <span className="block rounded-[2px] p-[6px] shadow-[0_10px_18px_-6px_rgba(26,18,51,.45),0_2px_4px_rgba(26,18,51,.2)] transition-transform duration-200 group-hover:-translate-y-1 group-focus-visible:-translate-y-1" style={{ width: w, background: f.frame }}>
        <span className="block p-2 shadow-[inset_0_1px_3px_rgba(26,18,51,.25)]" style={{ background: f.mat }}>
          <span className="block overflow-hidden" style={{ width: inner, height: h }}>
            {url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={url} alt="" onLoad={(e) => onRatio(show.id, e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)} className="h-full w-full object-cover" />
            ) : (
              <Poster {...show.poster} className="!h-full !rounded-none" />
            )}
          </span>
        </span>
      </span>
      <span className="mt-2 max-w-full truncate font-mono text-[10px] tracking-[0.06em] text-mute">{label}</span>
    </button>
  );
}

const Ghost = ({ w }: { w: number }) => (
  <div aria-hidden className="flex shrink-0 flex-col items-center opacity-60" style={{ width: w }}>
    <div className="h-5" />
    <div className="rounded-[2px] border-2 border-dashed border-lilac" style={{ width: w, height: Math.round(w * 1.3) }} />
  </div>
);

/** 다녀온 공연을 포스터 실제 비율의 액자에 담아 벽에 건다. 위에는 만난 작곡가 도감 카운터 */
export function Gallery({ liveIds }: { liveIds: ReadonlySet<string> }) {
  const { shows, remove } = useArchive();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<Show | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  const sorted = [...shows].sort((a, b) => (a.date < b.date ? -1 : 1));
  const w = width >= 560 ? 164 : 140;
  const now = Date.now();

  const met = new Map<string, number>();
  for (const s of shows) for (const c of s.composers) met.set(c, (met.get(c) ?? 0) + 1);
  const metList = COMPOSERS.filter((c) => met.has(c.slug)).sort((a, b) => met.get(b.slug)! - met.get(a.slug)!);

  return (
    <div>
      <div className="mt-4 rounded-2xl bg-white/60 px-4 py-4">
        <div className="flex items-baseline justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">Composers met</p>
          <p className="font-display text-[28px] leading-none tabular-nums">{metList.length}<span className="text-[16px] text-mute"> / {COMPOSERS.length}</span></p>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={COMPOSERS.length} aria-valuenow={metList.length} aria-label="만난 작곡가">
          <div className="h-full rounded-full bg-lime transition-all duration-700" style={{ width: `${(metList.length / COMPOSERS.length) * 100}%` }} />
        </div>
        {metList.length > 0 && (
          <p className="mt-3 flex flex-wrap gap-x-3 gap-y-0.5 font-display text-[20px] italic leading-tight text-ink">
            {metList.slice(0, 6).map((c) => <Link key={c.slug} href={`/composers/${c.slug}`}>{c.name_en}</Link>)}
            {metList.length > 6 && <span className="font-sans text-[13px] not-italic text-mute">+{metList.length - 6}</span>}
          </p>
        )}
      </div>

      <div ref={box} className="mt-4 overflow-hidden rounded-2xl bg-[#e6e0ff]/70 px-4 pb-8 pt-3">
        <div className="flex flex-wrap items-start justify-center gap-x-6 gap-y-6">
          {sorted.map((s, i) => (
            <Hung key={s.id} show={s} w={w} ratio={Math.min(1.9, Math.max(1.15, ratios[s.id] ?? 1.35))} i={i} fresh={now - s.at < FRESH_MS} onRatio={(id, v) => setRatios((p) => (p[id] === v ? p : { ...p, [id]: v }))} onOpen={() => setOpen(s)} />
          ))}
          {Array.from({ length: Math.max(0, 3 - sorted.length) }, (_, k) => <Ghost key={k} w={w} />)}
        </div>
        {!shows.length && <p className="mt-6 text-center text-[14px] font-light text-mute">공연 상세에서 &lsquo;다녀왔어요&rsquo;를 누르면 이 벽에 걸려요.</p>}
      </div>

      <Sheet open={open !== null} title={open?.title ?? ""} onClose={() => setOpen(null)}>
        {open && (
          <div className="flex gap-4 px-2 pb-4">
            <div className="w-24 shrink-0">
              {isRealPoster(open.poster.posterUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={open.poster.posterUrl} alt={`${open.title} 포스터`} className="w-full rounded-lg shadow-md" />
              ) : (
                <Poster {...open.poster} />
              )}
            </div>
            <div className="min-w-0 text-[14px]">
              <p className="font-mono text-[12px] text-velvet">{formatYmd(open.date)}</p>
              <p className="mt-1 text-mute">{open.venue}</p>
              <p className="mt-1 text-mute">곡목 {open.pieces}곡</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {liveIds.has(open.id) && <Link href={`/concerts/${encodeURIComponent(open.id)}`} className="press flex h-10 items-center rounded-full bg-ink px-4 text-[13px] font-bold text-white">공연 상세</Link>}
                <button type="button" onClick={() => { remove(open.id); setOpen(null); }} className="press h-10 rounded-full border border-line px-4 text-[13px] font-bold text-mute">벽에서 내리기</button>
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
