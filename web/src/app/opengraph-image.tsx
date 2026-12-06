import { BRAND_CARD_TEXT, BrandCard, cardText } from "@/lib/og-cards";
import { renderOg } from "@/lib/og-render";
import { getSiteUrl } from "@/lib/site";

// 사이트 전체(메인 · /my · 공연 상세의 폴백)에서 쓰는 공유 카드 1200×630
// (alt / size / contentType / revalidate 는 Next 가 정적으로 읽으므로 리터럴로 둡니다)
export const alt = "클픽 ClassicPick — 듣고 나서 고르는 클래식 공연";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 86400;

export default async function Image() {
  const host = new URL(getSiteUrl()).host;
  return renderOg(cardText([BRAND_CARD_TEXT, host]), (fontOk) => <BrandCard fontOk={fontOk} host={host} />);
}
