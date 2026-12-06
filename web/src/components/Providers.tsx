"use client";

import type { ReactNode } from "react";
import { PlayerProvider } from "@/components/PlayerProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { StickyPlayer } from "@/components/StickyPlayer";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <PlayerProvider>
      {children}
      <StickyPlayer />
      <ServiceWorkerRegister />
    </PlayerProvider>
  );
}
