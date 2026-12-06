"use client";

import { Heart } from "lucide-react";
import { useFavorites } from "@/lib/favorites";

interface Props {
  concertId: string;
  /** "icon" = 카드 모서리용 원형 버튼, "full" = 상세 페이지용 라벨 버튼 */
  variant?: "icon" | "full";
  className?: string;
}

export function FavButton({ concertId, variant = "icon", className = "" }: Props) {
  const { isFavorite, toggle } = useFavorites();
  const on = isFavorite(concertId);

  if (variant === "full") {
    return (
      <button
        type="button"
        onClick={() => toggle(concertId)}
        aria-pressed={on}
        className={`inline-flex h-12 items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition active:scale-[0.98] ${
          on ? "border-velvet bg-rose text-velvet" : "border-line bg-paper text-ink hover:border-velvet/40"
        } ${className}`}
      >
        <Heart key={String(on)} className={`h-[18px] w-[18px] ${on ? "animate-pop fill-velvet" : ""}`} aria-hidden />
        {on ? "예습함에 담았어요" : "예습함에 담기"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggle(concertId)}
      aria-pressed={on}
      aria-label={on ? "예습함에서 빼기" : "예습함에 담기"}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
        on ? "bg-rose text-velvet" : "text-mute hover:bg-sand"
      } ${className}`}
    >
      <Heart key={String(on)} className={`h-5 w-5 ${on ? "animate-pop fill-velvet" : ""}`} aria-hidden />
    </button>
  );
}
