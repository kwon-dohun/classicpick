"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isRealPoster, Poster } from "@/components/Poster";
import { Sheet } from "@/components/Sheet";
import { COMPOSERS } from "@/lib/composers";
import { type Show, useArchive } from "@/lib/archive";
import { formatYmd } from "@/lib/format";

const FRESH_MS = 20_000;

function Book({ show, w, ratio, i, fresh, onRatio, onOpen }: { show: Show; w: number; ratio: number; i: number; fresh: boolean; onRatio: (id: string, r: number) => void; onOpen: () => void }) {
  const d = Math.min(14, Math.max(5, 4 + show.pieces)); // 두께: 곡목이 많을수록 두꺼운 책
  const h = Math.round(w * ratio); // 높이: 포스터 실제 비율
  const url = isRealPoster(show.poster.posterUrl) ? show.poster.posterUrl : null;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${show.title} 열기`}
      style={{ width: w + d, height: h, animationDelay: fresh ? undefined : `${i * 45}ms` }}
      className={`relative shrink-0 transition-transform duration-200 hover:-translate-y-2 focus-visible:-translate-y-2 ${fresh ? "book-shelve" : "book-in"}`}
    >
      <span className="absolute left-0 top-0 block overflow-hidden rounded-[3px_2px_2px_3px] shadow-[3px_0_8px_rgba(26,18,51,.3)]" style={{ width: w, height: h }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" onLoad={(e) => onRatio(show.id, e.currentTarget.naturalHeight / e.currentTarget.naturalWidth)} className="h-full w-full object-cover" />
        ) : (
          <Poster {...show.poster} className="!h-full !rounded-none" />
        )}
        <span className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(90deg,rgba(0,0,0,.3),rgba(255,255,255,.2) 5%,rgba(0,0,0,0) 13%)" }} />
      </span>
      <span className="absolute right-0 top-[2px] rounded-r-[2px] shadow-[inset_2px_0_3px_rgba(0,0,0,.18)]" style={{ width: d, height: h - 4, background: "repeating-linear-gradient(90deg,#f6f1e6 0 1.5px,#d8d0bb 1.5px 3px)" }} />
    </button>
  );
}

/** 다녀온 공연을 포스터 비율 그대로의 높이로 책장에 세워 둔다 */
export function Shelf({ liveIds }: { liveIds: ReadonlySet<string> }) {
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
  const w = width >= 560 ? 120 : 88;
  const perRow = Math.max(2, Math.floor((width - 32) / (w + 18)));
  const rowCount = Math.max(2, Math.ceil(sorted.length / perRow));
  const rows = Array.from({ length: rowCount }, (_, r) => sorted.slice(r * perRow, (r + 1) * perRow));
  const now = Date.now();

  const counts = new Map<string, number>();
  for (const s of shows) for (const c of s.composers) counts.set(c, (counts.get(c) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const topName = top ? COMPOSERS.find((c) => c.slug === top[0])?.name_en : null;

  return (
    <div>
      <p className="mt-3 text-[14px] font-light text-mute">
        {shows.length ? `${shows.length}편을 다녀왔어요${topName ? ` · 가장 자주 만난 작곡가는 ${topName}` : ""}` : "공연 상세에서 '다녀왔어요'를 누르면 이 책장에 꽂혀요."}
      </p>
      <div ref={box} className="mt-6 overflow-hidden rounded-2xl bg-[#e6e0ff]/70 pb-3 pt-1">
        {rows.map((row, r) => (
          <div key={r} className="relative mt-4 first:mt-2">
            <div className="flex items-end gap-2 px-4" style={{ minHeight: Math.round(w * 1.5) + 8 }}>
              {row.map((s, i) => (
                <Book key={s.id} show={s} w={w} ratio={Math.min(1.9, Math.max(1.15, ratios[s.id] ?? 1.35))} i={r * perRow + i} fresh={now - s.at < FRESH_MS} onRatio={(id, v) => setRatios((p) => (p[id] === v ? p : { ...p, [id]: v }))} onOpen={() => setOpen(s)} />
              ))}
            </div>
            <div className="h-3 bg-gradient-to-b from-[#cdc2f6] to-[#a695ee] shadow-[0_10px_14px_-6px_rgba(26,18,51,.4)]" />
          </div>
        ))}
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
                <button type="button" onClick={() => { remove(open.id); setOpen(null); }} className="press h-10 rounded-full border border-line px-4 text-[13px] font-bold text-mute">책장에서 빼기</button>
              </div>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
