import type { Metadata } from "next";
import { ConcertDetail } from "@/components/ConcertDetail";
import { ConcertJsonLd } from "@/components/ConcertJsonLd";
import { concertDescription, concertMetaTitle } from "@/lib/seo";
import { findServerConcert, isMockConcert } from "@/lib/server-catalog";
import { SITE_NAME, absoluteUrl, concertPath } from "@/lib/site";

// 메타데이터/JSON-LD 용 서버 조회는 1시간마다 갱신 (본문은 기존처럼 클라이언트에서 로드)
export const revalidate = 3600;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = decodeURIComponent((await params).id);
  const concert = await findServerConcert(id);
  if (!concert) return { title: "공연 상세", robots: { index: false, follow: true } };

  const title = concertMetaTitle(concert);
  const description = concertDescription(concert);
  const path = concertPath(concert.id);
  return {
    title,
    description,
    alternates: { canonical: path },
    // 목업(가상) 공연은 검색 결과에 노출하지 않음
    robots: isMockConcert(concert) ? { index: false, follow: true } : undefined,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "ko_KR",
      url: absoluteUrl(path),
      title,
      description,
      // 이미지는 같은 폴더의 opengraph-image.tsx 가 자동으로 연결됩니다.
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ConcertPage({ params }: Props) {
  const id = decodeURIComponent((await params).id);
  const concert = await findServerConcert(id);
  return (
    <>
      {concert && !isMockConcert(concert) ? <ConcertJsonLd concert={concert} /> : null}
      <ConcertDetail id={id} />
    </>
  );
}
