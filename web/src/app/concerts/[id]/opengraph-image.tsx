import { BRAND_CARD_TEXT, BrandCard, ConcertCard, cardText, concertCardData } from "@/lib/og-cards";
import { renderOg } from "@/lib/og-render";
import { findServerConcert } from "@/lib/server-catalog";
import { getSiteUrl } from "@/lib/site";

// 카카오톡 · 커뮤니티에 공연 링크를 붙여넣을 때 보이는 썸네일: 공연명 / 일시 / 공연장 / 대표 곡 2~3개
export const alt = "클픽 공연 상세";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const host = new URL(getSiteUrl()).host;
  const concert = await findServerConcert(decodeURIComponent(id));

  // 없는 id 여도 404 대신 브랜드 카드를 돌려줘 공유 미리보기가 비지 않게 함
  if (!concert) {
    return renderOg(cardText([BRAND_CARD_TEXT, host]), (fontOk) => <BrandCard fontOk={fontOk} host={host} />);
  }
  const data = concertCardData(concert);
  const text = cardText([data.title, data.dateText, data.venue, ...data.pieces, host]);
  return renderOg(text, (fontOk) => <ConcertCard data={data} fontOk={fontOk} host={host} />);
}
