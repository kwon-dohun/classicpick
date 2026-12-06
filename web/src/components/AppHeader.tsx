"use client";
import type { ReactNode } from "react";

import { Bookmark, CalendarDays, Compass } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { useFavorites } from "@/lib/favorites";

export function AppHeader() {
  const pathname = usePathname();
  const { ids } = useFavorites();

  const link = (href: string, label: string, icon: ReactNode, active: boolean, badge?: number) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-sm sm:px-3 font-semibold transition ${
        active ? "bg-velvet text-ivory" : "text-ink/75 hover:bg-sand"
      }`}
    >
      {/* 좁은 화면(≈360px)에서 세 메뉴가 한 줄에 들어가도록 아이콘은 sm 이상에서만 */}
      <span className="hidden sm:inline-flex">{icon}</span>
      {label}
      {badge ? (
        <span
          className={`ml-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums ${
            active ? "bg-brass text-stage" : "bg-velvet text-ivory"
          }`}
        >
          {badge}
        </span>
      ) : null}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-ivory/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="클픽 홈">
          <Logo size={30} />
          <span className="font-display text-[22px] font-bold leading-none tracking-tight text-ink">클픽</span>
          <span className="hidden text-[10px] font-semibold tracking-[0.28em] text-brass-deep sm:inline">CLASSICPICK</span>
        </Link>
        <nav className="flex items-center gap-1" aria-label="주요 메뉴">
          {link("/", "일정", <CalendarDays className="h-4 w-4" aria-hidden />, pathname === "/" || pathname.startsWith("/concerts"))}
          {link("/discover", "탐색", <Compass className="h-4 w-4" aria-hidden />, pathname.startsWith("/discover"))}
          {link("/my", "예습함", <Bookmark className="h-4 w-4" aria-hidden />, pathname.startsWith("/my"), ids.length)}
        </nav>
      </div>
    </header>
  );
}
