// next/og(ImageResponse) 는 기본 폰트에 한글이 없어 글자가 □ 로 깨집니다.
// 카드에 실제로 그릴 글자만 Google Fonts 에서 서브셋(수 KB)으로 받아 쓰고,
// 실패하면 fontsource(jsDelivr) 의 한글 서브셋(woff)으로, 그마저 실패하면 null(= ASCII 폴백 카드)을 돌려줍니다.

export type OgFontFamily = "Noto Sans KR" | "Noto Serif KR";

const GOOGLE_UA = "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1";
const FONT_URL_RE = /src:\s*url\(([^)]+)\)\s*format\('(?:opentype|truetype|woff)'\)/;
const TIMEOUT_MS = 5000;

const slug = (f: OgFontFamily) => f.toLowerCase().replace(/\s+/g, "-");

async function getBuffer(url: string, init?: RequestInit): Promise<ArrayBuffer> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.arrayBuffer();
}

async function fromGoogle(family: OgFontFamily, weight: number, text: string): Promise<ArrayBuffer> {
  const css = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weight}&text=${encodeURIComponent(text)}`;
  const res = await fetch(css, { headers: { "User-Agent": GOOGLE_UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`css ${res.status}`);
  const m = FONT_URL_RE.exec(await res.text());
  if (!m?.[1]) throw new Error("font url not found");
  return getBuffer(m[1].replace(/^["']|["']$/g, ""));
}

async function fromFontsource(family: OgFontFamily, weight: number): Promise<ArrayBuffer> {
  return getBuffer(`https://cdn.jsdelivr.net/fontsource/fonts/${slug(family)}@latest/korean-${weight}-normal.woff`);
}

const memo = new Map<string, Promise<ArrayBuffer | null>>();

/** 글꼴 바이너리 (실패 시 null). 같은 글자 집합은 프로세스 안에서 재사용 */
export function loadOgFont(family: OgFontFamily, weight: 400 | 500 | 700, text: string): Promise<ArrayBuffer | null> {
  const chars = Array.from(new Set(Array.from(text))).sort().join("");
  const key = `${family}|${weight}|${chars}`;
  let p = memo.get(key);
  if (!p) {
    p = fromGoogle(family, weight, chars)
      .catch(() => fromFontsource(family, weight))
      .catch(() => null);
    memo.set(key, p);
    // 실패 결과는 캐시하지 않아 다음 요청에서 다시 시도
    void p.then((v) => {
      if (v === null) memo.delete(key);
    });
  }
  return p;
}

/** 한글/기호가 섞인 문자열을 ASCII 만 남긴다 (폰트 로드 실패 시 □ 방지용) */
export function asciiOnly(s: string): string {
  return s.replace(/[^\x20-\x7e]/g, "").replace(/\s+/g, " ").trim();
}
