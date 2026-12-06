"use client";

import { Pause, Play } from "lucide-react";
import { Equalizer } from "@/components/Equalizer";
import { usePlayer } from "@/components/PlayerProvider";
import type { Track } from "@/types/domain";

interface Props {
  track: Track;
  /** 이 곡을 눌렀을 때 이어서 재생될 큐 (보통 같은 공연의 매핑된 곡들) */
  queue: Track[];
  size?: "sm" | "md";
}

/** "▶ 하이라이트" 버튼. 현재 재생 중인 곡이면 이퀄라이저 + 일시정지로 바뀐다. */
export function PlayButton({ track, queue, size = "sm" }: Props) {
  const { current, playing, playTrack, togglePlayPause } = usePlayer();
  const active = current?.key === track.key;
  const isPlaying = active && playing;

  const base =
    size === "md"
      ? "h-11 gap-2 px-5 text-sm"
      : "h-9 gap-1.5 px-3 text-xs";

  return (
    <button
      type="button"
      onClick={() => (active ? togglePlayPause() : playTrack(track, queue))}
      aria-label={`${track.work.title_ko} ${isPlaying ? "일시정지" : "하이라이트 재생"}`}
      aria-pressed={active}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition active:scale-95 ${base} ${
        active
          ? "bg-velvet text-ivory shadow-[0_6px_16px_-8px_rgba(110,27,56,0.9)]"
          : "bg-rose text-velvet hover:bg-velvet hover:text-ivory"
      }`}
    >
      {isPlaying ? (
        <>
          <Equalizer className="text-brass" />
          <Pause className="h-3.5 w-3.5 fill-current" aria-hidden />
        </>
      ) : (
        <>
          <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
          하이라이트
        </>
      )}
    </button>
  );
}
