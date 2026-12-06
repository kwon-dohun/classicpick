"use client";

import { useEffect, useState } from "react";
import { loadCatalog } from "@/lib/data";
import type { Catalog } from "@/types/domain";

export interface CatalogState {
  catalog: Catalog | null;
  loading: boolean;
  error: string | null;
}

export function useCatalog(): CatalogState {
  const [state, setState] = useState<CatalogState>({ catalog: null, loading: true, error: null });
  useEffect(() => {
    let alive = true;
    loadCatalog().then(
      (catalog) => alive && setState({ catalog, loading: false, error: null }),
      (e: unknown) => alive && setState({ catalog: null, loading: false, error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
