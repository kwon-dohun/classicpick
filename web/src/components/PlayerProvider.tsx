"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { Track } from "@/types/domain";

/** StickyPlayer 가 등록하는 재생 엔진 (YouTube IFrame Player 제어) */
export interface PlayerEngine {
  toggle: () => void;
  stop: () => void;
}

interface QueueState {
  queue: Track[];
  index: number;
  /** 같은 곡을 다시 눌러도 처음부터 재시작되도록 하는 카운터 */
  nonce: number;
  repeat: boolean;
  expanded: boolean;
}

export interface PlayerContextValue {
  current: Track | null;
  queue: Track[];
  index: number;
  nonce: number;
  playing: boolean;
  repeat: boolean;
  expanded: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  /** queue 를 주면 그 목록(같은 공연의 매핑된 곡들)이 연속 재생 큐가 된다 */
  playTrack: (track: Track, queue?: Track[]) => void;
  playQueue: (tracks: Track[], startIndex?: number) => void;
  next: () => void;
  prev: () => void;
  close: () => void;
  toggleRepeat: () => void;
  toggleExpanded: () => void;
  togglePlayPause: () => void;
  /** 엔진 전용 */
  setPlaying: (v: boolean) => void;
  registerEngine: (engine: PlayerEngine | null) => void;
}

const INITIAL: QueueState = { queue: [], index: -1, nonce: 0, repeat: false, expanded: false };

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [st, setSt] = useState<QueueState>(INITIAL);
  const [playing, setPlaying] = useState(false);
  const engineRef = useRef<PlayerEngine | null>(null);

  const playTrack = useCallback((track: Track, queue?: Track[]) => {
    setSt((s) => {
      const q = queue && queue.some((t) => t.key === track.key) ? queue : [track];
      return { ...s, queue: q, index: q.findIndex((t) => t.key === track.key), nonce: s.nonce + 1 };
    });
  }, []);

  const playQueue = useCallback((tracks: Track[], startIndex = 0) => {
    if (tracks.length === 0) return;
    setSt((s) => ({
      ...s,
      queue: tracks,
      index: Math.min(Math.max(startIndex, 0), tracks.length - 1),
      nonce: s.nonce + 1,
    }));
  }, []);

  const next = useCallback(() => {
    setSt((s) => (s.index >= 0 && s.index < s.queue.length - 1 ? { ...s, index: s.index + 1, nonce: s.nonce + 1 } : s));
  }, []);

  const prev = useCallback(() => {
    setSt((s) => (s.index > 0 ? { ...s, index: s.index - 1, nonce: s.nonce + 1 } : { ...s, nonce: s.nonce + 1 }));
  }, []);

  const close = useCallback(() => {
    engineRef.current?.stop();
    setPlaying(false);
    setSt((s) => ({ ...INITIAL, repeat: s.repeat, nonce: s.nonce + 1 }));
  }, []);

  const toggleRepeat = useCallback(() => setSt((s) => ({ ...s, repeat: !s.repeat })), []);
  const toggleExpanded = useCallback(() => setSt((s) => ({ ...s, expanded: !s.expanded })), []);
  const togglePlayPause = useCallback(() => engineRef.current?.toggle(), []);
  const registerEngine = useCallback((e: PlayerEngine | null) => {
    engineRef.current = e;
  }, []);

  const value = useMemo<PlayerContextValue>(() => {
    const current = st.index >= 0 ? (st.queue[st.index] ?? null) : null;
    return {
      current,
      queue: st.queue,
      index: st.index,
      nonce: st.nonce,
      playing: current ? playing : false,
      repeat: st.repeat,
      expanded: st.expanded,
      hasPrev: st.index > 0,
      hasNext: st.index >= 0 && st.index < st.queue.length - 1,
      playTrack,
      playQueue,
      next,
      prev,
      close,
      toggleRepeat,
      toggleExpanded,
      togglePlayPause,
      setPlaying,
      registerEngine,
    };
  }, [st, playing, playTrack, playQueue, next, prev, close, toggleRepeat, toggleExpanded, togglePlayPause, registerEngine]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer 는 PlayerProvider 안에서만 사용할 수 있습니다");
  return ctx;
}
