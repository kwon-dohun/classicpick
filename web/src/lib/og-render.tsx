import type { ReactElement } from "react";
import { ImageResponse } from "next/og";
import { loadOgFont } from "@/lib/og-font";
import { OG_SIZE, SANS, SERIF } from "@/lib/og-cards";

/**
 * 한글 서브셋 폰트를 로드해 PNG 응답을 만든다.
 * 폰트 로드에 실패하면 build(false) 로 ASCII 폴백 카드를 그리고, 짧게만 캐시한다.
 */
export async function renderOg(text: string, build: (fontOk: boolean) => ReactElement): Promise<ImageResponse> {
  const [serif, sans] = await Promise.all([loadOgFont("Noto Serif KR", 700, text), loadOgFont("Noto Sans KR", 500, text)]);
  if (serif && sans) {
    return new ImageResponse(build(true), {
      ...OG_SIZE,
      fonts: [
        { name: SERIF, data: serif, weight: 700, style: "normal" },
        { name: SANS, data: sans, weight: 500, style: "normal" },
      ],
    });
  }
  return new ImageResponse(build(false), {
    ...OG_SIZE,
    headers: { "Cache-Control": "public, max-age=60, s-maxage=60" },
  });
}
