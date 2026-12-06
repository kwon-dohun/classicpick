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

/** 데스크톱(lg↑) 좌측 고정 레일: 워드마크 · 검색 알약 · 세로 탭. 그 아래 폭에서는 하단 탭바가 대신한다 */
export function SideRail() {
  const pathname = usePathname();
  const { ids } = useFavorites();
  const isActive = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/composers") : pathname.startsWith(href));
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[256px] flex-col border-r border-line bg-ivory px-8 py-8 lg:flex" aria-label="사이드 메뉴">
      <Link href="/" aria-label="classicpick 홈" className="press block"><Wordmark className="h-[56px] w-auto" /></Link>
      <Link href="/search" className="press mt-8 flex h-11 items-center gap-2 rounded-full border border-line bg-paper px-4 text-[14px] text-faint">
        <Search className="h-4 w-4" aria-hidden /> 검색
      </Link>
      <nav className="mt-10 flex flex-col gap-1" aria-label="주요 메뉴">
        {NAV.map(({ href, label }) => {
          const active = isActive(href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`press flex h-12 items-center gap-2 text-[20px] ${active ? "font-bold text-ink" : "font-medium text-mute hover:text-ink"}`}>
              {label}
              {active && <span className="h-1 w-1 rounded-full bg-ink" aria-hidden />}
              {href === "/my" && ids.length > 0 && <span className="font-mono text-[11px] text-mute">{ids.length}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
