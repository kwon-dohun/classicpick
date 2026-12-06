import { cache } from "react";
import { splitClassical } from "@/lib/classical";
import { fetchSupabaseConcerts, getSupabaseConfig, loadLocal } from "@/lib/data";
import type { Concert } from "@/types/domain";

// 서버(메타데이터 · OG 이미지 · sitemap)에서 공연 목록을 읽는 로더.
// 브라우저용 loadCatalog() 와 같은 정규화 함수를 재사용하되, 서버 프로세스에 영구 캐시되지 않도록
// Next fetch 캐시(1시간 재검증)와 요청 단위 React cache 만 사용합니다.

export const REVALIDATE_SECONDS = 3600;

const nextFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, next: { revalidate: REVALIDATE_SECONDS } } as RequestInit);

async function loadServerConcerts(): Promise<Concert[]> {
  const cfg = getSupabaseConfig();
  if (cfg) {
    try {
      return await fetchSupabaseConcerts(cfg, nextFetch);
    } catch {
      // Supabase 장애 시에도 sitemap / OG 가 깨지지 않도록 목업으로 대체
    }
  }
  return (await loadLocal()).concerts;
}

/** 클래식 전용 기준을 통과한 공연만 (브라우저 loadCatalog 와 같은 기준) */
export const getServerConcerts = cache(async (): Promise<Concert[]> => splitClassical(await loadServerConcerts()).kept);

export async function findServerConcert(id: string): Promise<Concert | null> {
  const all = await getServerConcerts();
  return all.find((c) => c.id === id) ?? null;
}

/** 목업 공연(kopis_id 가 MOCK- 로 시작)은 가상 데이터이므로 검색엔진에 노출하지 않습니다. */
export function isMockConcert(c: Pick<Concert, "kopis_id">): boolean {
  return c.kopis_id.startsWith("MOCK-");
}
