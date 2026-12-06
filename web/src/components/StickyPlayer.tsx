"use client";

import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Music2,
  Pause,
  Play,
  Repeat,
  Search,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePlayer } from "@/components/PlayerProvider";
import { getSegment, loadYouTubeApi, youtubeSearchUrl, youtubeWatchUrl, type Segment } from "@/lib/youtube";

// YT.PlayerState 값 (ambient const enum 은 isolatedModules 에서 쓸 수 없어 숫자로 사용)
const STATE_ENDED = 0;
const STATE_PLAYING = 1;
const STATE_PAUSED = 2;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

function fmt(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * 하단 고정 미니 플레이어.
 *  - 영상이 등록된 곡: YouTube IFrame Player API 로 highlight_start_sec ~ highlight_end_sec 구간만 재생.
 *    플레이어 프레임은 숨기지 않고 항상 보이게 둔다 (접힘: 썸네일 크기 / 펼침: 16:9 전체 폭).
 *  - 영상이 없는 곡(youtube_video_id === null): 에러 없이 label / note / cue guide 와
 *    "유튜브에서 이 구간 찾기" 버튼을 보여준다.
 */
export function StickyPlayer() {
  const p = usePlayer();
  const { current, nonce, repeat, hasNext, hasPrev, expanded, playing } = p;
  const { next, prev, close, setPlaying, registerEngine, toggleExpanded, toggleRepeat, togglePlayPause } = p;

  const asideRef = useRef<HTMLElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YT.Player | null>(null);
  const readyRef = useRef(false);
  const pendingRef = useRef<Segment | null>(null);
  const segRef = useRef<Segment | null>(null);
  const endedRef = useRef(false);
  const guardUntilRef = useRef(0);

  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [total, setTotal] = useState(0);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [cueOpen, setCueOpen] = useState(false);

  const trackKey = current?.key ?? null;
  const segment = current ? getSegment(current.work) : null;
  const hasVideo = segment !== null;

  // 이벤트 핸들러에서 항상 최신 값을 쓰기 위한 ref
  const latest = useRef({ repeat, hasNext, next });
  latest.current = { repeat, hasNext, next };

  const startSegment = useCallback((player: YT.Player, seg: Segment) => {
    endedRef.current = false;
    guardUntilRef.current = performance.now() + 900;
    player.loadVideoById({
      videoId: seg.videoId,
      startSeconds: seg.start,
      ...(seg.end !== null ? { endSeconds: seg.end } : {}),
    });
  }, []);

  const handleEnded = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    const { repeat: rep, hasNext: more, next: goNext } = latest.current;
    const player = playerRef.current;
    const seg = segRef.current;
    if (rep && player && seg) {
      startSegment(player, seg);
      return;
    }
    if (more) {
      goNext();
      return;
    }
    try {
      player?.pauseVideo();
    } catch {
      /* 플레이어가 이미 정리된 경우 */
    }
    setPlaying(false);
    setProgress(1);
  }, [setPlaying, startSegment]);

  // ---- 엔진 등록 (행의 ▶ 버튼과 플레이어 버튼이 같은 제어를 쓰도록) ---------------------------------
  useEffect(() => {
    registerEngine({
      toggle: () => {
        const player = playerRef.current;
        const seg = segRef.current;
        if (!player || !seg || !readyRef.current) return;
        const state = player.getPlayerState();
        if (state === STATE_PLAYING) player.pauseVideo();
        else if (endedRef.current) startSegment(player, seg);
        else player.playVideo();
      },
      stop: () => {
        try {
          playerRef.current?.stopVideo();
        } catch {
          /* ignore */
        }
      },
    });
    return () => registerEngine(null);
  }, [registerEngine, startSegment]);

  // ---- 곡 변경 / 같은 곡 재요청 시 재생 구간 로드 --------------------------------------------------
  useEffect(() => {
    setProgress(0);
    setElapsed(0);
    setTotal(0);
    setVideoError(null);
    setCueOpen(false);
    endedRef.current = false;
    segRef.current = segment;

    if (!segment) {
      // 영상이 없는 곡 -> 이전 재생을 멈추고 안내 UI 만 보여준다
      try {
        playerRef.current?.stopVideo();
      } catch {
        /* ignore */
      }
      setPlaying(false);
      return;
    }

    let cancelled = false;
    loadYouTubeApi()
      .then((YTNS) => {
        if (cancelled) return;
        const existing = playerRef.current;
        if (existing && readyRef.current) {
          startSegment(existing, segment);
          return;
        }
        pendingRef.current = segment;
        if (existing || !hostRef.current) return;

        // YT.Player 는 대상 요소를 iframe 으로 교체하므로 React 가 관리하는 노드와 분리된 자식에 마운트
        const mount = document.createElement("div");
        hostRef.current.appendChild(mount);
        playerRef.current = new YTNS.Player(mount, {
          width: "100%",
          height: "100%",
          videoId: segment.videoId,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            start: Math.floor(segment.start),
            ...(segment.end !== null ? { end: Math.ceil(segment.end) } : {}),
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              readyRef.current = true;
              const pending = pendingRef.current;
              pendingRef.current = null;
              if (pending) startSegment(e.target, pending);
            },
            onStateChange: (e) => {
              if (e.data === STATE_PLAYING) setPlaying(true);
              else if (e.data === STATE_PAUSED) setPlaying(false);
              else if (e.data === STATE_ENDED && performance.now() >= guardUntilRef.current) handleEnded();
            },
            onError: (e) => {
              setPlaying(false);
              setVideoError(
                e.data === 101 || e.data === 150
                  ? "이 영상은 외부 재생이 제한되어 있어요."
                  : "영상을 불러오지 못했어요.",
              );
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setVideoError("YouTube 플레이어를 불러오지 못했어요.");
      });

    return () => {
      cancelled = true;
    };
    // trackKey/nonce 가 바뀔 때만 구간을 다시 로드 (segment 는 trackKey 로부터 결정됨)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackKey, nonce]);

  // ---- 진행 바 갱신 (재생 중에만 폴링) ---------------------------------------------------------------
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const player = playerRef.current;
      const seg = segRef.current;
      if (!player || !seg || !readyRef.current) return;
      if (performance.now() < guardUntilRef.current) return;
      const t = player.getCurrentTime();
      const end = seg.end ?? player.getDuration();
      if (!Number.isFinite(t) || !Number.isFinite(end) || end <= seg.start) return;
      const span = end - seg.start;
      setProgress(clamp01((t - seg.start) / span));
      setElapsed(Math.max(0, t - seg.start));
      setTotal(span);
      if (seg.end !== null && t >= seg.end - 0.05) handleEnded();
    }, 200);
    return () => window.clearInterval(id);
  }, [playing, handleEnded]);

  // ---- 페이지 하단 여백용 CSS 변수 -------------------------------------------------------------------
  useEffect(() => {
    const el = asideRef.current;
    const root = document.documentElement;
    if (!el || !current) {
      root.style.setProperty("--player-h", "0px");
      return;
    }
    const set = () => root.style.setProperty("--player-h", `${el.getBoundingClientRect().height}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.setProperty("--player-h", "0px");
    };
  }, [current]);

  // 언마운트 시 플레이어 정리
  useEffect(
    () => () => {
      try {
        playerRef.current?.destroy();
      } catch {
        /* ignore */
      }
      playerRef.current = null;
      readyRef.current = false;
    },
    [],
  );

  const onSeek = (value: number) => {
    const player = playerRef.current;
    const seg = segRef.current;
    if (!player || !seg || !readyRef.current) return;
    const end = seg.end ?? player.getDuration();
    if (!Number.isFinite(end)) return;
    const ratio = clamp01(value / 1000);
    endedRef.current = false;
    player.seekTo(seg.start + ratio * (end - seg.start), true);
    setProgress(ratio);
  };

  const work = current?.work ?? null;
  const compactFrame = !expanded;
  const sliderStyle = { "--p": `${progress * 100}%` } as CSSProperties;
  const totalSec = total || (segment && segment.end !== null ? segment.end - segment.start : 0);

  // 구조(특히 영상 프레임 호스트)는 항상 동일하게 유지해야 iframe 이 재마운트로 사라지지 않는다.
  // 재생 중인 곡이 없을 때는 aside 전체가 숨겨지지만 이때 영상은 이미 정지된 상태다.
  const lastName = work ? work.composer_en.trim().split(/\s+/).pop() ?? "" : "";
  const timeText = `${fmt(elapsed)} / ${fmt(totalSec)}`;

  return (
    <aside
      ref={asideRef}
      aria-label="하이라이트 미니 플레이어"
      aria-hidden={current ? undefined : true}
      className={current ? "fixed inset-x-0 bottom-[var(--tabbar-h,0px)] z-50 lg:left-[256px] px-2 pb-[calc(env(safe-area-inset-bottom)+8px)] sm:px-3" : "hidden"}
    >
      <div className={`animate-sheet no-scrollbar relative mx-auto max-h-[88dvh] overflow-y-auto overscroll-contain rounded-[20px] bg-stage text-ivory shadow-[0_-12px_40px_-8px_rgba(26,18,51,0.5)] ${expanded ? "max-w-[680px] lg:max-w-[960px]" : "max-w-[680px]"}`}>
        {expanded && current && (
          <div className="flex items-center justify-between px-4 pt-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ivory/60">Now playing · 30 sec</p>
            <div className="flex">
              <IconBtn label="플레이어 접기" onClick={toggleExpanded}><ChevronDown className="h-5 w-5" /></IconBtn>
              <IconBtn label="플레이어 닫기" onClick={close}><X className="h-4 w-4" /></IconBtn>
            </div>
          </div>
        )}

        <div className={expanded && hasVideo ? "flex flex-col gap-3 px-4 pb-4 pt-2 lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-start lg:gap-8 lg:px-6 lg:pb-6" : "flex items-center gap-3 px-3 py-2"}>
          {/* 영상 프레임: display:none 으로 숨기지 않고 접힘=작은 썸네일, 펼침=16:9 전체 폭으로 항상 노출 */}
          <div
            className={
              hasVideo
                ? compactFrame
                  ? "relative h-11 w-[78px] shrink-0 overflow-hidden rounded-lg bg-black"
                  : "relative aspect-video w-full overflow-hidden rounded-[64px_64px_8px_8px] bg-black sm:rounded-2xl"
                : "hidden"
            }
          >
            <div ref={hostRef} className="absolute inset-0 [&_iframe]:block [&_iframe]:h-full [&_iframe]:w-full" />
            {videoError && (
              <div className="absolute inset-0 flex items-center justify-center bg-stage-2 p-2 text-center text-[11px] text-ivory/80">
                <Info className="mr-1 h-3.5 w-3.5 shrink-0" aria-hidden /> {compactFrame ? "재생 불가" : videoError}
              </div>
            )}
          </div>
          {current && work && !hasVideo && (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-velvet text-lime" aria-hidden>
              <Music2 className="h-5 w-5" />
            </div>
          )}

          {current && work && !expanded && (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-bold">{lastName ? `${lastName} · ` : ""}{work.title_ko}</p>
                <p className="truncate font-mono text-[10.5px] text-ivory/60">{hasVideo ? `${timeText} · ` : ""}{current.concertTitle}</p>
              </div>
              {hasVideo ? (
                <button type="button" onClick={togglePlayPause} aria-label={playing ? "일시정지" : "재생"} className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime text-ink">
                  {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
                </button>
              ) : (
                <a href={youtubeSearchUrl(work)} target="_blank" rel="noopener noreferrer" className="press flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-lime px-4 text-[13px] font-bold text-ink">
                  <Search className="h-4 w-4" aria-hidden /> 찾기
                </a>
              )}
              {hasVideo && <IconBtn label="플레이어 펼치기" onClick={toggleExpanded}><ChevronUp className="h-5 w-5" /></IconBtn>}
              <IconBtn label="플레이어 닫기" onClick={close}><X className="h-4 w-4" /></IconBtn>
            </>
          )}

          {current && work && expanded && (
            <div className="min-w-0">
              {lastName && <p className="font-display text-[clamp(44px,14vw,58px)] italic leading-none tracking-[-0.03em]">{lastName}</p>}
              <p className="mt-2 text-[15px] font-bold leading-snug">{work.title_ko}</p>
              <p className="mt-0.5 text-[12px] text-ivory/60">{work.highlight_label}</p>
              {hasVideo ? (
                <>
                  <div className="mt-3">
                    <input
                      type="range" min={0} max={1000} step={1}
                      value={Math.round(progress * 1000)}
                      onChange={(e) => onSeek(Number(e.target.value))}
                      aria-label="하이라이트 구간 재생 위치"
                      className="cp-range" style={sliderStyle}
                    />
                    <p className="flex justify-between font-mono text-[10.5px] tabular-nums text-ivory/55"><span>{fmt(elapsed)}</span><span>{fmt(totalSec)}</span></p>
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-3">
                    <IconBtn label="처음부터" onClick={prev}><SkipBack className="h-[20px] w-[20px]" /></IconBtn>
                    <button type="button" onClick={togglePlayPause} aria-label={playing ? "일시정지" : "재생"} className="press flex h-16 w-16 items-center justify-center rounded-full bg-lime text-ink">
                      {playing ? <Pause className="h-7 w-7 fill-current" /> : <Play className="ml-1 h-7 w-7 fill-current" />}
                    </button>
                    <IconBtn label="다음 공연 곡" onClick={next} disabled={!hasNext}><SkipForward className="h-[20px] w-[20px]" /></IconBtn>
                    <IconBtn label={repeat ? "구간 반복 끄기" : "구간 반복 켜기"} onClick={toggleRepeat} active={repeat}><Repeat className="h-[18px] w-[18px]" /></IconBtn>
                  </div>
                  <p className="mt-3 text-[12.5px] leading-relaxed text-ivory/70">{work.highlight_cue_guide}</p>
                </>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-ivory/90">{work.one_line_note}</p>
                  <a href={youtubeSearchUrl(work)} target="_blank" rel="noopener noreferrer" className="press inline-flex h-11 items-center gap-2 rounded-full bg-lime px-5 text-[13px] font-bold text-ink">
                    <Search className="h-4 w-4" aria-hidden /> 유튜브에서 이 구간 찾기
                  </a>
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                <Link href={`/concerts/${encodeURIComponent(current.concertId)}`} className="press flex h-11 items-center justify-center rounded-full border border-ivory/25 text-[13.5px] font-bold">
                  공연 상세 · 예매 보기
                </Link>
                {segment && (
                  <a href={youtubeWatchUrl(segment)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1 text-[12px] text-ivory/60 hover:text-ivory">
                    전체 곡은 YouTube에서 <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {current && work && hasVideo && videoError && (
          <div className="bg-stage-2 px-3 py-2">
            <a href={youtubeSearchUrl(work)} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 text-xs font-semibold text-lime">
              <Search className="h-3.5 w-3.5" aria-hidden /> 유튜브에서 이 구간 찾기
            </a>
          </div>
        )}

        {!expanded && hasVideo && <div className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-lime" style={{ width: `calc((100% - 24px) * ${progress})` }} aria-hidden />}
      </div>
    </aside>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-30 ${
        active ? "bg-lime/20 text-lime" : "text-ivory/80 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}
