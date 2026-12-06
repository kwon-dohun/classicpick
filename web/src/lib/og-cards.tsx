// next/og(satori) 로 그리는 공유 카드 2종. satori 는 CSS 일부만 지원하므로
//  - 자식이 둘 이상인 요소는 반드시 display:flex
//  - 문자열 말줄임은 직접(clip) 처리
// 하는 규칙을 지킵니다.
import { Logo } from "@/components/Logo";
import { formatDateTime, venueShort } from "@/lib/format";
import { asciiOnly } from "@/lib/og-font";
import { clip, featuredPieces } from "@/lib/seo";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import type { Concert } from "@/types/domain";

export const OG_SIZE = { width: 1200, height: 630 } as const;
export const SERIF = "OgHead"; // 제목용 굵은 고딕 (확정본: 명조 사용 안 함)
export const SANS = "OgSans";

const C = {
  paper: "#f3f0ff",
  ink: "#1a1233",
  accent: "#4b2fe0",
  mute: "#6b6490",
  line: "#dcd5f2",
};


// 앱 로고(ink 라운드 사각 + 세리프 c + 버밀리언 점)를 그대로 재사용
function Mark({ size }: { size: number }) {
  return Logo({ size });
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
            color: C.ink,
            letterSpacing: -0.5,
          }}
        >
          {fontOk ? SITE_NAME : "ClassicPick"}
        </div>
        {fontOk ? (
          <div style={{ display: "flex", marginLeft: 14, fontFamily: SANS, fontSize: 20, color: C.accent, letterSpacing: 3 }}>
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
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, backgroundColor: C.paper }}>
      <Brand fontOk={fontOk} host={host} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", width: 96, height: 6, borderRadius: 3, backgroundColor: C.accent, marginBottom: 32 }} />
        <div style={{ display: "flex", flexDirection: "column", fontFamily: fontOk ? SERIF : SANS, fontSize: fontOk ? 92 : 80, fontWeight: 700, color: C.ink, lineHeight: 1.18, letterSpacing: -1 }}>
          <div style={{ display: "flex" }}>{fontOk ? "듣고 나서 고르는" : "Listen first,"}</div>
          <div style={{ display: "flex" }}>{fontOk ? "클래식 공연" : "then choose."}</div>
        </div>
        <div style={{ display: "flex", marginTop: 28, fontFamily: SANS, fontSize: 34, color: C.ink }}>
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
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, backgroundColor: C.paper }}>
        <Brand fontOk={false} host={host} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontFamily: SANS, fontSize: 40, color: C.ink }}>Classical concert preview</div>
          <div style={{ display: "flex", marginTop: 16, fontFamily: SANS, fontSize: 96, fontWeight: 700, color: C.ink }}>{date}</div>
        </div>
        <div style={{ display: "flex", fontFamily: SANS, fontSize: 28, color: C.mute }}>Listen to the highlights before you book.</div>
      </div>
    );
  }
  const t = titleSize(data.title);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: "52px 64px 48px", backgroundColor: C.paper }}>
      <Brand fontOk host={host} />
      <div style={{ display: "flex", flexDirection: "column", marginTop: 40 }}>
        <div style={{ display: "flex", fontFamily: SERIF, fontSize: t.size, fontWeight: 700, color: C.ink, lineHeight: 1.18, letterSpacing: -1, wordBreak: "keep-all" }}>{t.text}</div>
        <div style={{ display: "flex", alignItems: "center", marginTop: 24, fontFamily: SANS, fontSize: 32, color: C.ink }}>
          <div style={{ display: "flex" }}>{data.dateText}</div>
          <div style={{ display: "flex", width: 8, height: 8, borderRadius: 4, backgroundColor: C.accent, margin: "0 18px" }} />
          <div style={{ display: "flex" }}>{data.venue}</div>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: "auto" }}>
        {data.pieces.length > 0 ? (
          <div style={{ display: "flex", fontFamily: SANS, fontSize: 20, color: C.accent, letterSpacing: 4, marginBottom: 12 }}>PROGRAM</div>
        ) : null}
        {data.pieces.map((p, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", marginTop: i === 0 ? 0 : 10, fontFamily: SANS, fontSize: 30, color: C.ink }}>
            <div style={{ display: "flex", width: 12, height: 12, borderRadius: 6, backgroundColor: C.accent, marginRight: 18 }} />
            <div style={{ display: "flex" }}>{p}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
