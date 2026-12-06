"use client";

import { useCallback, useSyncExternalStore } from "react";

const EMPTY: readonly string[] = Object.freeze([]);

/** localStorage 에 id 목록을 저장하는 즐겨찾기 스토어 (공연·작곡가가 키만 달리 쓴다) */
function createFavorites(KEY: string) {
  let cache: readonly string[] | null = null;
  const listeners = new Set<() => void>();

  function read(): readonly string[] {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return EMPTY;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return EMPTY;
      return parsed.filter((v): v is string => typeof v === "string");
    } catch {
      return EMPTY;
    }
  }

  function snapshot(): readonly string[] {
    if (cache === null) cache = read();
    return cache;
  }

  function emit() {
    for (const l of listeners) l();
  }

  function write(next: readonly string[]) {
    cache = next;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // 사생활 보호 모드 등 저장 불가 시에도 메모리 상태는 유지
    }
    emit();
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

  return function useStore() {
    const ids = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
    const isFavorite = useCallback((id: string) => ids.includes(id), [ids]);
    const toggle = useCallback((id: string) => {
      const cur = snapshot();
      write(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
    }, []);
    return { ids, isFavorite, toggle };
  };
}

export const useFavorites = createFavorites("classicpick:favorites:v1");
export const useFavoriteComposers = createFavorites("classicpick:fav-composers:v1");
