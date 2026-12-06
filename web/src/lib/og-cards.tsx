// next/og(satori) 로 그리는 공유 카드 2종. satori 는 CSS 일부만 지원하므로
//  - 자식이 둘 이상인 요소는 반드시 display:flex
//  - 문자열 말줄임은 직접(clip) 처리
// 하는 규칙을 지킵니다.
import { formatDateTime, venueShort } from "@/lib/format";
import { asciiOnly } from "@/lib/og-font";
import { clip, featuredPieces } from "@/lib/seo";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import type { Concert } from "@/types/domain";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const SERIF = "OgSerif";
export const SANS = "OgSans";

const C = {
  stage: "#130e18",
  stage2: "#1e1626",
  ivory: "#f7f1e6",
  velvet: "#8a2347",
  velvetDeep: "#3d0e20",
  brass: "#c19a4f",
  brassLight: "#e6c982",
  mute: "#b9aebf",
};

const BG = `radial-gradient(900px 520px at 100% 0%, rgba(193,154,79,0.22), rgba(193,154,79,0) 62%), radial-gradient(800px 560px at 0% 100%, rgba(138,35,71,0.45), rgba(138,35,71,0) 60%), linear-gradient(135deg, ${C.stage2}, ${C.stage})`;

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
      <rect width="512" height="512" rx="116" fill={C.velvet} />
      <g fill={C.brassLight}>
        <ellipse cx="190" cy="352" rx="58" ry="42" transform="rotate(-22 190 352)" />
        <ellipse cx="350" cy="318" rx="58" ry="42" transform="rotate(-22 350 318)" />
        <rect x="226" y="142" width="22" height="206" rx="4" />
        <rect x="386" y="108" width="22" height="206" rx="4" />
        <path d="M226 138 L408 98 L408 150 L226 192 Z" />
      </g>
    </svg>
  );
}

function Brand({ fontOk, host }: { fontOk: boolean; host: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <Mark size={60} />
        <div
          style={{
            display: "flex",
            marginLeft: 18,
            fontFamily: fontOk ? SERIF : SANS,
            fontSize: 36,
            fontWeight: 700,
            color: C.ivory,
            letterSpacing: -0.5,
          }}
        >
          {fontOk ? SITE_NAME : "ClassicPick"}
        </div>
        {fontOk ? (
          <div style={{ display: "flex", marginLeft: 14, fontFamily: SANS, fontSize: 20, color: C.brass, letterSpacing: 3 }}>
            CLASSICPICK
          </div>
        ) : null}
      </div>
      <div style={{ display: "flex", fontFamily: SANS, fontSize: 22, color: C.mute }}>{host}</div>
    </div>
  );
}

function titleSize(title: string): { size: number; text: string } {
  const len = Array.from(title).length;
  for (const [size, lines] of [[72, 2], [60, 2], [50, 2]] as const) {
    if (len <= lines * Math.floor(1088 / size)) return { size, text: title };
  }
  return { size: 44, text: clip(title, 3 * Math.floor(1088 / 44) - 2) };
}

/** 메인 / 공통 카드 */
export function BrandCard({ fontOk, host }: { fontOk: boolean; host: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, backgroundImage: BG, backgroundColor: C.stage }}>
      <Brand fontOk={fontOk} host={host} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", width: 96, height: 6, borderRadius: 3, backgroundColor: C.brass, marginBottom: 32 }} />
        <div style={{ display: "flex", flexDirection: "column", fontFamily: fontOk ? SERIF : SANS, fontSize: fontOk ? 92 : 80, fontWeight: 700, color: C.ivory, lineHeight: 1.18, letterSpacing: -1 }}>
          <div style={{ display: "flex" }}>{fontOk ? "듣고 나서 고르는" : "Listen first,"}</div>
          <div style={{ display: "flex" }}>{fontOk ? "클래식 공연" : "then choose."}</div>
        </div>
        <div style={{ display: "flex", marginTop: 28, fontFamily: SANS, fontSize: 34, color: C.brassLight }}>
          {fontOk ? "곡마다 하이라이트를 먼저 듣고, 마음에 드는 클래식 공연만 골라요" : "Classical concerts in Seoul, previewed in highlights"}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", fontFamily: SANS, fontSize: 26, color: C.mute }}>
        {fontOk ? "국내 클래식 공연 · 예매처 링크" : "Classical concerts in Korea"}
      </div>
    </div>
  );
}

export interface ConcertCardData {
  title: string;
  dateText: string;
  venue: string;
  pieces: string[];
}

export function concertCardData(c: Concert): ConcertCardData {
  return {
    title: c.title.trim(),
    dateText: formatDateTime(c.concert_date),
    venue: venueShort(c.venue),
    pieces: featuredPieces(c, 3).map((p) => clip(p, 34)),
  };
}

/** 카드에 그려질 모든 문자열 → 폰트 서브셋 대상 */
export function cardText(extra: string[]): string {
  return `${SITE_NAME}ClassicPick${SITE_TAGLINE}${extra.join("")}0123456789.:()·-/ `;
}
export const BRAND_CARD_TEXT = "곡마다 하이라이트를 먼저 듣고, 마음에 드는 클래식 공연만 골라요국내 클래식 공연 · 예매처 링크";

/** 공연 상세 카드 */
export function ConcertCard({ data, fontOk, host }: { data: ConcertCardData; fontOk: boolean; host: string }) {
  if (!fontOk) {
    // 한글 폰트를 못 받았을 때: □ 대신 ASCII 만으로 구성한 카드
    const date = asciiOnly(data.dateText.replace(/\([^)]*\)/g, ""));
    return (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, backgroundImage: BG, backgroundColor: C.stage }}>
        <Brand fontOk={false} host={host} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontFamily: SANS, fontSize: 40, color: C.brassLight }}>Classical concert preview</div>
          <div style={{ display: "flex", marginTop: 16, fontFamily: SANS, fontSize: 96, fontWeight: 700, color: C.ivory }}>{date}</div>
        </div>
        <div style={{ display: "flex", fontFamily: SANS, fontSize: 28, color: C.mute }}>Listen to the highlights before you book.</div>
      </div>
    );
  }
  const t = titleSize(data.title);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: "52px 64px 48px", backgroundImage: BG, backgroundColor: C.stage }}>
      <Brand fontOk host={host} />
      <div style={{ display: "flex", flexDirection: "column", marginTop: 40 }}>
        <div style={{ display: "flex", fontFamily: SERIF, fontSize: t.size, fontWeight: 700, color: C.ivory, lineHeight: 1.18, letterSpacing: -1, wordBreak: "keep-all" }}>{t.text}</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 24, fontFamily: SANS, fontSize: 32, color: C.brassLight }}>
          <div style={{ display: "flex" }}>{data.dateText}</div>
          <div style={{ display: "flex", width: 8, height: 8, borderRadius: 4, backgroundColor: C.brass, margin: "0 18px" }} />
          <div style={{ display: "flex" }}>{data.venue}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
        {data.pieces.length > 0 ? (
          <div style={{ display: "flex", fontFamily: SANS, fontSize: 20, color: C.brass, letterSpacing: 4, marginBottom: 12 }}>PROGRAM</div>
        ) : null}
        {data.pieces.map((p, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", marginTop: i === 0 ? 0 : 10, fontFamily: SANS, fontSize: 30, color: C.ivory }}>
            <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, backgroundColor: C.velvet, border: `2px solid ${C.brass}`, marginRight: 18 }} />
            <div style={{ display: "flex" }}>{p}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
