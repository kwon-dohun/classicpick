import type { MasterWork } from "@/types/domain";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export interface Segment {
  videoId: string;
  start: number;
  /** null 이면 영상 끝까지 */
  end: number | null;
}

/** 즉시 임베드 재생이 가능한 곡이면 재생 구간을 돌려주고, 아니면 null (-> Graceful Fallback UI) */
export function getSegment(work: MasterWork): Segment | null {
  const id = work.youtube_video_id;
  if (typeof id !== "string" || !VIDEO_ID.test(id)) return null;
  const s = work.highlight_start_sec;
  const e = work.highlight_end_sec;
  const hasS = typeof s === "number" && Number.isFinite(s) && s >= 0;
  const hasE = typeof e === "number" && Number.isFinite(e) && e >= 0;
  if (hasS && hasE) {
    if ((e as number) <= (s as number)) return { videoId: id, start: 0, end: null };
    return { videoId: id, start: s as number, end: e as number };
  }
  if (hasS) return { videoId: id, start: s as number, end: null };
  return { videoId: id, start: 0, end: null };
}

export function youtubeSearchUrl(work: MasterWork): string {
  const q = work.youtube_search_query || `${work.composer_en} ${work.title_en}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

export function youtubeWatchUrl(seg: Segment): string {
  const t = seg.start > 0 ? `&t=${Math.floor(seg.start)}s` : "";
  return `https://www.youtube.com/watch?v=${seg.videoId}${t}`;
}

let apiPromise: Promise<typeof YT> | null = null;

/** IFrame Player API 를 한 번만 로드 */
export function loadYouTubeApi(): Promise<typeof YT> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<typeof YT>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT && window.YT.Player) resolve(window.YT);
      else reject(new Error("YT unavailable"));
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => {
      apiPromise = null;
      reject(new Error("YouTube IFrame API 로드 실패"));
    };
    document.head.appendChild(tag);
  });
  return apiPromise;
}
