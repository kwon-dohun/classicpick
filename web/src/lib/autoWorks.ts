import autoJson from "../../data/auto_highlights.json";
import { COMPOSERS } from "@/lib/composers";
import type { MasterWork } from "@/types/domain";

interface AutoRec {
  status: string;
  composer?: string | null;
  video_id?: string;
  start?: number;
  end?: number;
  source?: string;
}

const AUTO = autoJson as Record<string, AutoRec>;
const norm = (t: string) => t.replace(/\s+/g, " ").trim();

function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** "G. Bizet: 카르멘 …" 처럼 앞에 작곡가 표기가 있으면 곡명만 남긴다 */
function displayTitle(raw: string): string {
  const m = raw.match(/^[^:]{2,40}:\s*(.+)$/);
  return norm(m ? m[1] : raw);
}

/** 마스터에 없는 곡목에 파이프라인(pipeline/auto_highlights.py)이 자동으로 고른 하이라이트가 있으면 곡으로 만들어 준다 (사람 검수 전) */
export function autoWorkFor(rawTitle: string): MasterWork | null {
  const rec = AUTO[norm(rawTitle)];
  if (!rec || rec.status !== "ok" || !rec.video_id || rec.start == null) return null;
  const c = COMPOSERS.find((x) => x.slug === rec.composer);
  return {
    slug: `auto-${hash(norm(rawTitle))}`,
    composer_ko: c?.name_ko ?? "",
    composer_en: c?.name_full_en ?? "",
    title_ko: displayTitle(rawTitle),
    title_en: "",
    aliases: [],
    category: "ORCHESTRAL",
    instrument: null,
    highlight_label: rec.source === "heatmap" ? "인기 구간 (자동 선정)" : "도입부 (자동 선정)",
    highlight_cue_guide: "",
    one_line_note: "",
    mood_tags: [],
    youtube_search_query: norm(rawTitle),
    youtube_video_id: rec.video_id,
    highlight_start_sec: rec.start,
    highlight_end_sec: rec.end ?? rec.start + 30,
  };
}
