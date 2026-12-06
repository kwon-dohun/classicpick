"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo, Wordmark } from "@/components/Logo";
import { useFavorites } from "@/lib/favorites";

const NAV = [
  { href: "/", label: "일정" },
  { href: "/discover", label: "탐색" },
  { href: "/my", label: "예습함" },
];

export function AppHeader() {
  const pathname = usePathname();
  const { ids } = useFavorites();
  const isActive = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/concerts") : pathname.startsWith(href));

  return (
    <header className="app-header sticky top-0 z-40 bg-ivory/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="press flex items-center gap-2" aria-label="classicpick 홈">
          <Logo size={28} />
          <Wordmark className="h-[22px] w-auto" />
        </Link>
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
      </div>
    </header>
  );
}
