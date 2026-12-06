import { getSupabaseConfig, normalizeWork } from "@/lib/data";
import type { MasterWork } from "@/types/domain";

// 탐색(/discover)은 공연에 포함되지 않은 곡까지 150곡 전체를 다룬다 -> 공연 카탈로그와 별도로 마스터 곡을 읽는다.
//  - Supabase 설정이 있으면 master_works 테이블 (직접 채운 유튜브 ID/구간 · mood_tags 가 들어 있는 원본)
//  - 없거나 실패하면 web/data/master_works_150.json

export interface MasterCatalog {
  works: MasterWork[];
  source: "supabase" | "mock";
  fallbackReason?: string;
}

async function loadLocal(): Promise<MasterWork[]> {
  const m = await import("../../data/master_works_150.json");
  return (m.default as unknown as MasterWork[]).map(normalizeWork);
}

export async function fetchSupabaseMasterWorks(
  cfg: { url: string; anonKey: string },
  fetchImpl: typeof fetch = fetch,
): Promise<MasterWork[]> {
  const res = await fetchImpl(`${cfg.url}/rest/v1/master_works?select=*&order=slug.asc&limit=1000`, {
    headers: { apikey: cfg.anonKey, Authorization: `Bearer ${cfg.anonKey}`, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status} ${res.statusText}`.trim());
  const rows = (await res.json()) as MasterWork[];
  if (!Array.isArray(rows) || rows.length === 0) throw new Error("master_works 가 비어 있습니다");
  return rows.map(normalizeWork);
}

let cached: Promise<MasterCatalog> | null = null;

export function loadMasterCatalog(): Promise<MasterCatalog> {
  if (cached) return cached;
  cached = (async (): Promise<MasterCatalog> => {
    const cfg = getSupabaseConfig();
    if (cfg) {
      try {
        return { works: await fetchSupabaseMasterWorks(cfg), source: "supabase" };
      } catch (e) {
        return { works: await loadLocal(), source: "mock", fallbackReason: e instanceof Error ? e.message : String(e) };
      }
    }
    return { works: await loadLocal(), source: "mock" };
  })();
  cached.catch(() => {
    cached = null;
  });
  return cached;
}
