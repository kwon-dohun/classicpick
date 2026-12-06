import type { Metadata } from "next";
import { DiscoverFeed } from "@/components/DiscoverFeed";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "30초 탐색",
  description: "웅장한, 서정적인, 경쾌한… 오늘 기분에 맞는 분위기를 고르고 클래식 하이라이트를 한 소절씩 넘겨 들어보세요.",
  alternates: { canonical: "/discover" },
  openGraph: {
    type: "website",
    siteName: "클픽",
    locale: "ko_KR",
    url: absoluteUrl("/discover"),
    title: "30초 탐색 | 클픽",
    description: "분위기로 고르는 클래식 — 하이라이트를 먼저 듣고 공연까지 이어가요.",
  },
};

export default function DiscoverPage() {
  return <DiscoverFeed />;
}
