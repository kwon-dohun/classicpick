"use client";

import { useCallback, useSyncExternalStore } from "react";
import { posterProps } from "@/lib/concert";
import type { Concert } from "@/types/domain";

/** "다녀왔어요"를 누른 순간의 공연 스냅샷. 공연이 끝나 목록에서 사라져도 책장에 남도록 포스터·제목을 그대로 저장한다 */
export interface Show {
  id: string;
  title: string;
  venue: string;
  /** 공연 시작 ISO 시각 */
  date: string;
  /** 곡목 수 (책 두께로 쓴다) */
  pieces: number;
  /** 작곡가 slug */
  composers: string[];
  poster: ReturnType<typeof posterProps>;
  /** 책장에 꽂은 시각(ms) */
  at: number;
}

const KEY = "classicpick:archive:v1";
const EMPTY: readonly Show[] = Object.freeze([]);
let cache: readonly Show[] | null = null;
const listeners = new Set<() => void>();

function read(): readonly Show[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(parsed)) return EMPTY;
    return parsed.filter((s): s is Show => Boolean(s) && typeof s.id === "string" && typeof s.title === "string" && typeof s.date === "string" && Boolean(s.poster));
  } catch {
    return EMPTY;
  }
}
const snapshot = () => (cache ??= read());

function write(next: readonly Show[]) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 저장이 막혀도 이번 방문 동안은 메모리 상태를 유지
  }
  for (const l of listeners) l();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useArchive() {
  const shows = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const has = useCallback((id: string) => shows.some((s) => s.id === id), [shows]);
  const toggle = useCallback((c: Concert) => {
    const cur = snapshot();
    if (cur.some((s) => s.id === c.id)) return write(cur.filter((s) => s.id !== c.id));
    write([...cur, { id: c.id, title: c.title, venue: c.venue, date: c.concert_date, pieces: c.programs.length, composers: c.composers, poster: posterProps(c), at: Date.now() }]);
  }, []);
  const remove = useCallback((id: string) => write(snapshot().filter((s) => s.id !== id)), []);
  return { shows, has, toggle, remove };
}
