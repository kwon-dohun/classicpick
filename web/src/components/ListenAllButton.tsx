"use client";

import { Headphones } from "lucide-react";
import { usePlayer } from "@/components/PlayerProvider";
import { tracksOfConcert } from "@/lib/filter";
import type { Concert } from "@/types/domain";

interface Props {
  concert: Concert;
  size?: "sm" | "lg";
  className?: string;
}

/** 공연의 매핑된 곡들을 미니 플레이어 큐에 순서대로 담아 연속 재생/탐색 */
export function ListenAllButton({ concert, size = "sm", className = "" }: Props) {
  const { playQueue } = usePlayer();
  const tracks = tracksOfConcert(concert);
  const disabled = tracks.length === 0;
  const dim = size === "lg" ? "h-12 px-6 text-[15px]" : "h-10 px-4 text-sm";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => playQueue(tracks, 0)}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-lime font-bold text-ink shadow-[0_10px_24px_-14px_rgba(75,47,224,0.55)] transition active:scale-[0.98] disabled:border disabled:border-dashed disabled:border-mute/50 disabled:bg-transparent disabled:text-mute disabled:shadow-none ${dim} ${className}`}
    >
      <Headphones className="h-[18px] w-[18px]" aria-hidden />
      {disabled ? "30초 하이라이트 준비 중" : `하이라이트 이어 듣기 · ${tracks.length}곡`}
    </button>
  );
}
