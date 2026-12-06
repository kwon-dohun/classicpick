"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/Logo";
import { useFavorites } from "@/lib/favorites";

const NAV = [
  { href: "/", label: "작곡가" },
  { href: "/schedule", label: "일정" },
  { href: "/my", label: "내 목록" },
];

export function AppHeader() {
  const pathname = usePathname();
  const { ids } = useFavorites();
  const isActive = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/composers") : pathname.startsWith(href));

  return (
    <header className="app-header sticky top-0 z-40 border-b border-line/70 bg-ivory/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="press flex items-center gap-2" aria-label="classicpick 홈">
          <Wordmark className="h-[52px] w-auto" />
        </Link>
        <div className="flex items-center gap-1">
        <nav className="hidden items-center gap-1 md:flex" aria-label="주요 메뉴">
          {NAV.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`press inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-bold ${
                isActive(href) ? "bg-ink text-white" : "text-mute hover:bg-sand"
              }`}
            >
              {label}
              {href === "/my" && ids.length > 0 && <span className="text-[12px] tabular-nums opacity-70">{ids.length}</span>}
            </Link>
          ))}
        </nav>
        <Link href="/search" aria-label="검색" className="press flex h-11 w-11 items-center justify-center rounded-full"><Search className="h-5 w-5" strokeWidth={1.8} aria-hidden /></Link>
        </div>
      </div>
    </header>
  );
}
