"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { Wordmark } from "@/components/Logo";

/** 모바일·태블릿 상단 헤더 (데스크톱 lg↑ 은 SideRail 이 대신한다) */
export function AppHeader() {
  return (
    <header className="app-header sticky top-0 z-40 border-b border-line/70 bg-ivory/85 backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="press flex items-center gap-2" aria-label="classicpick 홈">
          <Wordmark className="h-[52px] w-auto" />
        </Link>
        <Link href="/search" aria-label="검색" className="press flex h-11 w-11 items-center justify-center rounded-full">
          <Search className="h-5 w-5" strokeWidth={1.8} aria-hidden />
        </Link>
      </div>
    </header>
  );
}
