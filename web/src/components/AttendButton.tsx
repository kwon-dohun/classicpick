"use client";

import { Check, Ticket } from "lucide-react";
import Link from "next/link";
import { useArchive } from "@/lib/archive";
import type { Concert } from "@/types/domain";

/** "다녀왔어요" → 내 갤러리 벽에 걸린다. 이미 걸었으면 갤러리로 가는 링크로 바뀐다 */
export function AttendButton({ concert }: { concert: Concert }) {
  const { has, toggle } = useArchive();
  if (has(concert.id)) {
    return (
      <span className="flex items-center gap-1">
        <Link href="/my" className="press animate-pop flex h-10 items-center gap-1.5 rounded-full bg-lime px-4 text-[13px] font-bold text-ink">
          <Check className="h-4 w-4" aria-hidden /> 벽에 걸었어요
        </Link>
        <button type="button" onClick={() => toggle(concert)} className="press h-10 px-2 text-[12px] text-mute" aria-label="벽에서 내리기">취소</button>
      </span>
    );
  }
  return (
    <button type="button" onClick={() => toggle(concert)} className="press flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-[13px] font-bold text-ink">
      <Ticket className="h-4 w-4" aria-hidden /> 다녀왔어요
    </button>
  );
}
