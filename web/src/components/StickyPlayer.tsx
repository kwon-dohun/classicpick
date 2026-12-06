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
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePlayer } from "@/components/PlayerProvider";
import { shortComposer } from "@/lib/format";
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
  return (
    <aside
      ref={asideRef}
      aria-label="하이라이트 미니 플레이어"
      aria-hidden={current ? undefined : true}
      className={current ? "fixed inset-x-0 bottom-[var(--tabbar-h,0px)] z-50 px-0 pb-[env(safe-area-inset-bottom)] sm:px-3" : "hidden"}
    >
      <div className="animate-sheet mx-auto max-h-[85dvh] max-w-[680px] overflow-y-auto overscroll-contain rounded-t-[22px] border border-white/10 bg-stage text-ivory shadow-[0_-12px_40px_-8px_rgba(20,8,24,0.55)] sm:rounded-[22px]">
        {hasVideo && (
          <div className="px-3 pt-1">
            <input
              type="range"
              min={0}
              max={1000}
              step={1}
              value={Math.round(progress * 1000)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="하이라이트 구간 재생 위치"
              className="cp-range"
              style={sliderStyle}
            />
          </div>
        )}

        <div className={expanded && hasVideo ? "flex flex-col gap-3 px-3 pb-3 pt-1" : "flex items-start gap-3 px-3 pb-2 pt-2"}>
          {/* 영상 프레임: display:none 으로 숨기지 않고 접힘=썸네일 크기, 펼침=16:9 전체 폭으로 항상 노출 */}
          <div
            className={
              hasVideo
                ? compactFrame
                  ? "relative h-[72px] w-32 shrink-0 overflow-hidden rounded-xl bg-black"
                  : "relative aspect-video w-full overflow-hidden rounded-2xl bg-black"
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
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-velvet to-velvet-deep text-brass"
              aria-hidden
            >
              <Music2 className="h-6 w-6" />
            </div>
          )}

          {current && work && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] tracking-wide text-brass/90">
                {p.index + 1}/{p.queue.length} · {current.concertTitle}
              </p>
              <p className="truncate font-display text-[15px] font-bold leading-snug">{work.title_ko}</p>
              <p className="truncate text-xs text-ivory/65">{shortComposer(work.composer_ko)}</p>

              {hasVideo ? (
                <>
                  <p className="mt-1 truncate text-xs text-ivory/90">
                    <span className="mr-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-brass">하이라이트</span>
                    {work.highlight_label}
                  </p>
                  {expanded && (
                    <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-ivory/80">
                      <p>{work.one_line_note}</p>
                      <p className="text-ivory/60">{work.highlight_cue_guide}</p>
                      <p className="flex items-center gap-3 pt-0.5 tabular-nums text-ivory/55">
                        <span>
                          {fmt(elapsed)} / {fmt(totalSec)}
                        </span>
                        {segment && (
                          <a
                            href={youtubeWatchUrl(segment)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-brass underline-offset-2 hover:underline"
                          >
                            YouTube에서 보기 <ExternalLink className="h-3 w-3" aria-hidden />
                          </a>
                        )}
                      </p>
                    </div>
                  )}
                  {videoError && !expanded && <p className="mt-1 text-[11px] text-rose">{videoError}</p>}
                </>
              ) : (
                <div className="mt-1 space-y-1">
                  <p className="text-xs font-semibold text-brass">{work.highlight_label}</p>
                  <p className="text-xs text-ivory/90">{work.one_line_note}</p>
                  <button
                    type="button"
                    onClick={() => setCueOpen((v) => !v)}
                    className="text-left text-[11px] leading-relaxed text-ivory/60"
                    aria-expanded={cueOpen}
                  >
                    <span className={cueOpen ? "" : "line-clamp-2"}>{work.highlight_cue_guide}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={close}
            aria-label="플레이어 닫기"
            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ivory/60 transition hover:bg-white/10 hover:text-ivory"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {current && work && (
          <div className="flex items-center gap-1.5 border-t border-white/10 px-3 py-2">
            <IconBtn label="이전 곡" onClick={prev} disabled={!hasPrev && !hasVideo}>
              <SkipBack className="h-[18px] w-[18px]" />
            </IconBtn>

            {hasVideo ? (
              <button
                type="button"
                onClick={togglePlayPause}
                aria-label={playing ? "일시정지" : "재생"}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-brass text-stage shadow-[0_6px_18px_-6px_rgba(193,154,79,0.8)] transition active:scale-95"
              >
                {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
              </button>
            ) : (
              <a
                href={youtubeSearchUrl(work)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-brass px-4 text-sm font-semibold text-stage transition active:scale-[0.98]"
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden />
                <span className="truncate">유튜브에서 이 구간 찾기</span>
              </a>
            )}

            <IconBtn label="다음 곡" onClick={next} disabled={!hasNext}>
              <SkipForward className="h-[18px] w-[18px]" />
            </IconBtn>

            {hasVideo && (
              <>
                <IconBtn label={repeat ? "구간 반복 끄기" : "구간 반복 켜기"} onClick={toggleRepeat} active={repeat}>
                  <Repeat className="h-[18px] w-[18px]" />
                </IconBtn>
                <div className="ml-auto" />
                <IconBtn label={expanded ? "플레이어 접기" : "플레이어 펼치기"} onClick={toggleExpanded}>
                  {expanded ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
                </IconBtn>
              </>
            )}
          </div>
        )}

        {current && work && hasVideo && videoError && (
          <div className="border-t border-white/10 bg-stage-2 px-3 py-2">
            <a
              href={youtubeSearchUrl(work)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 text-xs font-semibold text-brass"
            >
              <Search className="h-3.5 w-3.5" aria-hidden /> 유튜브에서 이 구간 찾기
            </a>
          </div>
        )}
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
        active ? "bg-brass/20 text-brass" : "text-ivory/80 hover:bg-white/10"
      }`}
    >
      {children}
    </button>
  );
}
