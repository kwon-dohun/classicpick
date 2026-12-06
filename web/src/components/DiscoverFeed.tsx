"use client";

import { ChevronLeft, ChevronRight, Shuffle } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { DdayChip } from "@/components/DdayChip";
import { PlayButton } from "@/components/PlayButton";
import { EmptyState, LoadError } from "@/components/StateViews";
import { buildDeck, tagCounts, trackForWork, upcomingConcertsByWork } from "@/lib/discover";
import { CATEGORY_LABEL, ddayInfo, formatDateTime, instrumentLabel, shortComposer, venueShort } from "@/lib/format";
import { loadMasterCatalog, type MasterCatalog } from "@/lib/master";
import { MOOD_ACCENT, MOOD_TAGS, moodTagsOf, type MoodTag } from "@/lib/mood";
import { getSegment } from "@/lib/youtube";
import { useCatalog } from "@/lib/useCatalog";
import type { Concert, MasterWork } from "@/types/domain";

const SWIPE_PX = 70;
const SHOW_CONCERTS = 3;

function useMasterCatalog() {
  const [state, setState] = useState<{ master: MasterCatalog | null; error: string | null }>({ master: null, error: null });
  useEffect(() => {
    let alive = true;
    loadMasterCatalog().then(
      (master) => alive && setState({ master, error: null }),
      (e: unknown) => alive && setState({ master: null, error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable;
}

export function DiscoverFeed() {
  const { catalog, loading: catLoading, error: catError } = useCatalog();
  const { master, error: masterError } = useMasterCatalog();

  const [tag, setTag] = useState<MoodTag | null>(null);
  const [onlyUpcoming, setOnlyUpcoming] = useState(false);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const [index, setIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);

  const upcoming = useMemo(() => (catalog ? upcomingConcertsByWork(catalog.concerts) : new Map<string, Concert[]>()), [catalog]);
  const works = master?.works ?? [];
  const counts = useMemo(() => tagCounts(works, upcoming, onlyUpcoming), [works, upcoming, onlyUpcoming]);
  const deck = useMemo(() => buildDeck(works, upcoming, { tag, onlyUpcoming, seed }), [works, upcoming, tag, onlyUpcoming, seed]);
  const hasAnyTag = useMemo(() => works.some((w) => moodTagsOf(w).length > 0), [works]);

  const safeIndex = deck.length === 0 ? 0 : Math.min(index, deck.length - 1);
  const work = deck[safeIndex] ?? null;

  // ---- 이동 -------------------------------------------------------------
  const dirRef = useRef<1 | -1>(1);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const go = useCallback(
    (d: 1 | -1) => {
      if (deck.length < 2) return;
      dirRef.current = d;
      setShowAll(false);
      setIndex((i) => (Math.min(i, deck.length - 1) + d + deck.length) % deck.length);
    },
    [deck.length],
  );
  const reshuffle = useCallback(() => {
    dirRef.current = 1;
    setSeed(Math.floor(Math.random() * 2 ** 31));
    setIndex(0);
    setShowAll(false);
  }, []);
  const pickTag = (t: MoodTag | null) => {
    setTag(t);
    setIndex(0);
    setShowAll(false);
  };
  const toggleUpcoming = () => {
    setOnlyUpcoming((v) => !v);
    setIndex(0);
    setShowAll(false);
  };

  // 카드가 바뀔 때 슬라이드-인 (모션 감소 설정이면 생략)
  const slug = work?.slug;
  useEffect(() => {
    const el = cardRef.current;
    if (!el || !slug || typeof el.animate !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [
        { opacity: 0, transform: `translateX(${dirRef.current * 36}px) scale(0.98)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }, [slug]);

  // 키보드 좌우 화살표
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // ---- 터치/마우스 스와이프 ---------------------------------------------
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; captured: boolean } | null>(null);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("a,button,[data-noswipe]")) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, captured: false };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (!d.captured) {
      if (Math.abs(my) > 12 && Math.abs(my) > Math.abs(mx)) {
        drag.current = null; // 세로 스크롤 의도
        return;
      }
      if (Math.abs(mx) < 8) return;
      d.captured = true;
      setDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* 일부 환경에서 캡처 실패해도 동작에는 문제 없음 */
      }
    }
    setDx(mx);
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const moved = e.clientX - d.x;
    setDragging(false);
    setDx(0);
    if (!cancelled && d.captured && Math.abs(moved) >= SWIPE_PX) go(moved < 0 ? 1 : -1);
  };

  // ---- 렌더 -------------------------------------------------------------
  if (catError || masterError) return <Wrap><LoadError message={catError ?? masterError ?? ""} /></Wrap>;
  if (catLoading || !master || !catalog) {
    return (
      <Wrap>
        <div role="status" aria-label="곡을 불러오는 중" className="skeleton mt-6 h-[420px] w-full rounded-[28px]" />
      </Wrap>
    );
  }

  const total = deck.length;
  const concerts = work ? (upcoming.get(work.slug) ?? []) : [];
  const shown = showAll ? concerts : concerts.slice(0, SHOW_CONCERTS);

  return (
    <Wrap>
      <header className="pb-4 pt-8 sm:pt-10">
        <p className="animate-rise text-[11px] font-bold tracking-[0.32em] text-brass-deep">30초 탐색</p>
        <h1 className="animate-rise mt-2 font-display text-[28px] font-bold leading-[1.25] tracking-tight text-ink [animation-delay:60ms] sm:text-[36px]">
          오늘 기분에 맞는 곡,
          <br />
          <span className="text-velvet">한 소절씩 넘겨 들어요</span>
        </h1>
      </header>

      {/* 분위기 태그 */}
      <div role="group" aria-label="분위기 태그" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar">
        {([null, ...MOOD_TAGS] as (MoodTag | null)[]).map((t) => {
          const active = tag === t;
          const n = counts.get(t ?? "ALL") ?? 0;
          return (
            <button
              key={t ?? "ALL"}
              type="button"
              aria-pressed={active}
              data-testid={`mood-chip-${t ?? "ALL"}`}
              onClick={() => pickTag(t)}
              className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition active:scale-95 ${
                active ? "border-velvet bg-velvet text-ivory" : "border-line bg-paper text-ink/80 hover:border-velvet/50"
              }`}
            >
              {t ?? "전체"}
              <span className={`text-[11px] font-bold tabular-nums ${active ? "text-brass" : "text-mute"}`}>{n}</span>
            </button>
          );
        })}
      </div>

      {/* 예정 공연 토글 */}
      <button
        type="button"
        role="switch"
        aria-checked={onlyUpcoming}
        data-testid="upcoming-switch"
        onClick={toggleUpcoming}
        className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3 text-left transition hover:border-velvet/40"
      >
        <span>
          <span className="block text-sm font-semibold text-ink">예정 공연 있는 곡만 보기</span>
          <span className="block text-xs text-mute">바로 예매할 수 있는 곡만 모아봐요</span>
        </span>
        <span aria-hidden className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${onlyUpcoming ? "bg-velvet" : "bg-line"}`}>
          <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-paper shadow transition-all ${onlyUpcoming ? "left-[22px]" : "left-0.5"}`} />
        </span>
      </button>

      {!hasAnyTag && (
        <p className="mt-3 rounded-2xl bg-sand px-4 py-3 text-xs leading-relaxed text-brass-deep">
          곡에 분위기 태그가 아직 없어요. Supabase 에 최신 schema.sql 과 seed_master_works.sql 을 적용하면 태그가 채워져요.
        </p>
      )}

      {work === null ? (
        <div className="mt-6">
          <EmptyState title="조건에 맞는 곡이 없어요">
            분위기나 ‘예정 공연’ 조건을 바꿔 보세요.
            <div className="mt-4">
              <button
                type="button"
                onClick={() => {
                  setTag(null);
                  setOnlyUpcoming(false);
                  setIndex(0);
                }}
                className="inline-flex h-10 items-center rounded-full bg-velvet px-5 text-sm font-semibold text-ivory"
              >
                필터 초기화
              </button>
            </div>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-5 flex items-center justify-between">
            <p className="text-sm font-semibold tabular-nums text-ink/70" data-testid="deck-counter" aria-live="polite">
              {safeIndex + 1} <span className="text-mute">/ {total}</span>
              <span className="sr-only">{` · ${work.title_ko}`}</span>
            </p>
            <button
              type="button"
              onClick={reshuffle}
              data-testid="shuffle"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-paper px-4 text-sm font-semibold text-velvet transition hover:border-velvet/50 active:scale-95"
            >
              <Shuffle className="h-4 w-4" aria-hidden /> 셔플
            </button>
          </div>

          <div
            ref={cardRef}
            role="group"
            aria-roledescription="카드"
            aria-label={`${shortComposer(work.composer_ko)} ${work.title_ko}`}
            data-testid="deck-card"
            data-slug={work.slug}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={(e) => endDrag(e, false)}
            onPointerCancel={(e) => endDrag(e, true)}
            style={{
              touchAction: "pan-y",
              transform: dx ? `translateX(${dx}px) rotate(${dx / 60}deg)` : undefined,
              transition: dragging ? "none" : "transform 0.2s ease-out",
              opacity: dx ? Math.max(0.55, 1 - Math.abs(dx) / 420) : undefined,
            }}
            className="mt-3 select-none overflow-hidden rounded-[28px] border border-line bg-paper shadow-[0_24px_48px_-28px_rgba(27,20,32,0.55)]"
          >
            <WorkFace work={work} concerts={concerts} />
            <ConcertSection concerts={shown} total={concerts.length} showAll={showAll} onMore={() => setShowAll(true)} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={total < 2}
              data-testid="prev"
              className="inline-flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-line bg-paper text-sm font-semibold text-ink/80 transition hover:border-velvet/50 active:scale-95 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden /> 이전
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={total < 2}
              data-testid="next"
              className="inline-flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-velvet text-sm font-semibold text-ivory transition hover:bg-velvet-deep active:scale-95 disabled:opacity-40"
            >
              다음 <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-3 text-center text-[11px] text-mute">
            <span className="hidden sm:inline">← → 키로 넘길 수 있어요 · </span>
            <span className="sm:hidden">카드를 좌우로 밀어 넘겨보세요 · </span>
            {master.source === "mock" && "데모 데이터"}
          </p>
        </>
      )}
    </Wrap>
  );
}

function Wrap({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-xl overflow-x-clip px-4 pb-[calc(var(--player-h,0px)+2.5rem)]">{children}</div>;
}

function WorkFace({ work, concerts }: { work: MasterWork; concerts: Concert[] }) {
  const tags = moodTagsOf(work);
  const accent = MOOD_ACCENT[tags[0] ?? "웅장한"];
  const seg = getSegment(work);
  const seconds = seg && seg.end !== null ? Math.round(seg.end - seg.start) : null;
  const track = trackForWork(work, concerts[0]);

  return (
    <div
      className="relative bg-stage px-5 pb-6 pt-6 text-ivory sm:px-7 sm:pt-7"
      style={{ backgroundImage: `radial-gradient(420px 260px at 90% -10%, ${accent}66, transparent 70%), linear-gradient(160deg, #1e1626, #130e18)` }}
    >
      <div className="flex flex-wrap gap-1.5" data-testid="mood-badges">
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1.5 rounded-full bg-ivory/10 px-3 py-1 text-xs font-semibold text-ivory ring-1 ring-ivory/15">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: MOOD_ACCENT[t] }} />
            {t}
          </span>
        ))}
      </div>

      <p className="mt-5 text-[13px] font-semibold tracking-wide text-brass">
        {work.composer_ko}
        <span className="ml-2 text-xs font-medium text-ivory/50">
          {CATEGORY_LABEL[work.category]}
          {work.instrument ? ` · ${instrumentLabel(work.instrument)}` : ""}
        </span>
      </p>
      <h2 className="mt-1.5 font-display text-[26px] font-bold leading-[1.25] tracking-tight sm:text-[32px]" data-testid="work-title">
        {work.title_ko}
      </h2>

      <div className="mt-5 rounded-2xl bg-ivory/[0.07] p-4 ring-1 ring-ivory/10">
        <p className="text-[11px] font-bold tracking-[0.2em] text-brass">HIGHLIGHT{seconds ? ` · 약 ${seconds}초` : ""}</p>
        <p className="mt-1 text-[17px] font-semibold leading-snug">{work.highlight_label}</p>
        <p className="mt-2 text-[14px] leading-relaxed text-ivory/75">“{work.one_line_note}”</p>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <PlayButton track={track} queue={[track]} size="md" />
        {!seg && <span className="text-xs text-ivory/55">영상 준비 중 — 누르면 유튜브 검색으로 안내해요</span>}
      </div>
    </div>
  );
}

function ConcertSection({
  concerts,
  total,
  showAll,
  onMore,
}: {
  concerts: Concert[];
  total: number;
  showAll: boolean;
  onMore: () => void;
}) {
  return (
    <section className="px-5 pb-5 pt-5 sm:px-7" aria-label="예정 공연" data-testid="concert-section">
      <h3 className="text-[15px] font-bold text-ink">
        이 곡을 연주하는 예정 공연 <span className="text-velvet tabular-nums">({total}건)</span>
      </h3>
      {total === 0 ? (
        <p className="mt-2 rounded-xl bg-sand/70 px-4 py-3 text-sm text-mute" data-testid="no-concerts">
          현재 예정된 공연이 없어요
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {concerts.map((c) => (
            <li key={c.id}>
              <Link
                href={`/concerts/${encodeURIComponent(c.id)}`}
                data-testid="concert-link"
                className="flex items-center gap-3 rounded-2xl border border-line bg-ivory/60 p-3 transition hover:border-velvet/50 hover:bg-rose/40"
              >
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[14px] font-semibold leading-snug text-ink">{c.title}</p>
                  <p className="mt-0.5 truncate text-xs text-mute">
                    {formatDateTime(c.concert_date)} · {venueShort(c.venue)}
                  </p>
                </div>
                <DdayChip info={ddayInfo(c)} />
                <ChevronRight className="h-4 w-4 shrink-0 text-mute" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!showAll && total > SHOW_CONCERTS && (
        <button type="button" onClick={onMore} className="mt-2 h-9 w-full rounded-xl text-sm font-semibold text-velvet hover:bg-rose/40">
          +{total - SHOW_CONCERTS}건 더 보기
        </button>
      )}
    </section>
  );
}
