"use client";

import { Bookmark, CalendarDays, Music2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useFavorites } from "@/lib/favorites";

const TABS = [
  { href: "/", label: "작곡가", Icon: Music2 },
  { href: "/schedule", label: "일정", Icon: CalendarDays },
  { href: "/my", label: "내 목록", Icon: Bookmark },
] as const;

/** 모바일 하단 탭바. 공연 상세에서는 하단 예매 바가 대신 자리를 차지하므로 숨긴다 */
export function BottomTabs() {
  const pathname = usePathname();
  const { ids } = useFavorites();
  const ref = useRef<HTMLElement>(null);
  const hidden = pathname.startsWith("/concerts/");

  // 다른 하단 고정 요소(미니 플레이어 등)가 탭바 위로 올라오도록 높이를 CSS 변수로 알린다
  useEffect(() => {
    const root = document.documentElement;
    const set = () => root.style.setProperty("--tabbar-h", ref.current && ref.current.offsetHeight > 0 ? `${ref.current.offsetHeight}px` : "0px");
    set();
    window.addEventListener("resize", set);
    return () => {
      window.removeEventListener("resize", set);
      root.style.setProperty("--tabbar-h", "0px");
    };
  }, [hidden]);

  if (hidden) return null;
  const isActive = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/composers") : pathname.startsWith(href));

  return (
    <nav
      ref={ref}
      aria-label="주요 메뉴"
      className="tabbar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map(({ href, label, Icon }) => {
          const active = isActive(href);
          return (
            <li key={href} className="flex-1">
              <Link href={href} aria-current={active ? "page" : undefined} className="press relative flex h-14 flex-col items-center justify-center gap-0.5">
                <span className={`relative transition-colors ${active ? "text-velvet" : "text-faint"}`}>
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.4 : 2} aria-hidden />
                  {href === "/my" && ids.length > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-velvet px-1 text-[10px] font-bold text-white tabular-nums">
                      {ids.length}
                    </span>
                  )}
                </span>
                <span className={`text-[11px] font-semibold ${active ? "text-velvet" : "text-faint"}`}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
