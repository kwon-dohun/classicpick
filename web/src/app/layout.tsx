import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/AppHeader";
import { SideRail } from "@/components/SideRail";
import { BottomTabs } from "@/components/BottomTabs";
import { Providers } from "@/components/Providers";
import { SITE_NAME, SITE_TAGLINE, getSiteUrl } from "@/lib/site";
import "./globals.css";

const DESCRIPTION =
  "국내 클래식 공연 일정과 예매처 링크를 한눈에, 곡마다 가장 좋은 하이라이트 구간을 먼저 들어볼 수 있는 입문자 친화 서비스.";

export const metadata: Metadata = {
  // 상대경로 OG 이미지/canonical 을 절대 URL 로 풀어주는 기준 (NEXT_PUBLIC_SITE_URL, 기본 https://classicpick.vercel.app)
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "클픽 ClassicPick — 듣고 나서 고르는 클래식 공연",
    template: "%s | 클픽",
  },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "ko_KR",
    title: `클픽 ClassicPick — ${SITE_TAGLINE}`,
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: `클픽 ClassicPick — ${SITE_TAGLINE}`, description: DESCRIPTION },
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "클픽", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#f3f0ff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        {/* 폰트는 점진적 향상: 로드에 실패해도 시스템 한글 폰트로 자연스럽게 대체됩니다 */}
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Hanken+Grotesk:wght@500;700&family=Geist+Mono:wght@400;500&display=swap"
        />
      </head>
      <body className="min-h-dvh bg-ivory font-sans text-ink antialiased">
        <Providers>
          <SideRail />
          <div className="lg:pl-[256px]">
            <AppHeader />
            <main className="pb-[var(--tabbar-h,0px)]">{children}</main>
          </div>
          <BottomTabs />
        </Providers>
      </body>
    </html>
  );
}
