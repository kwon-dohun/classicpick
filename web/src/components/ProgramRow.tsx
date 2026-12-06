"use client";

import { PlayButton } from "@/components/PlayButton";
import { CATEGORY_LABEL, instrumentLabel, shortComposer } from "@/lib/format";
import { trackOfProgram } from "@/lib/filter";
import type { Concert, Program, Track } from "@/types/domain";

export function PendingBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-dashed border-line bg-sand/60 px-2.5 py-1 text-[11px] font-medium text-mute ${className}`}
    >
      미리듣기 준비 중
    </span>
  );
}

interface Props {
  concert: Concert;
  program: Program;
  queue: Track[];
  variant: "compact" | "full";
}

export function ProgramRow({ concert, program, queue, variant }: Props) {
  const work = program.work;
  const track = trackOfProgram(concert, program);

  if (variant === "compact") {
    return (
      <li className="flex items-center gap-3 py-2.5">
        <span className="w-5 shrink-0 text-center font-display text-sm font-bold text-brass-deep tabular-nums">
          {program.order_index}
        </span>
        <div className="min-w-0 flex-1">
          {work ? (
            <>
              {work.composer_ko && <p className="truncate text-[11px] text-mute">{shortComposer(work.composer_ko)}</p>}
              <p className="line-clamp-2 text-[14px] font-semibold leading-snug">{work.title_ko}</p>
              <p className="truncate text-[11px] text-brass-deep">{work.highlight_label}</p>
            </>
          ) : (
            <p className="text-[14px] leading-snug text-ink/90">{program.raw_title}</p>
          )}
        </div>
        {track ? <PlayButton track={track} queue={queue} /> : <PendingBadge />}
      </li>
    );
  }

  return (
    <li className="rounded-2xl border border-line bg-paper p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sand font-display text-sm font-bold text-velvet tabular-nums">
          {program.order_index}
        </span>
        <div className="min-w-0 flex-1">
          {work ? (
            <>
              <p className="text-xs text-mute">
                {work.composer_ko} <span className="text-mute/70">· {work.composer_en}</span>
              </p>
              <h3 className="mt-0.5 font-display text-[17px] font-bold leading-snug">{work.title_ko}</h3>
              <p className="mt-0.5 text-xs italic text-mute">{work.title_en}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-ink/80">
                  {CATEGORY_LABEL[work.category]}
                </span>
                {work.instrument && (
                  <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-medium text-ink/80">
                    {instrumentLabel(work.instrument)}
                  </span>
                )}
              </div>
            </>
          ) : (
            <>
              <h3 className="font-display text-[16px] font-bold leading-snug">{program.raw_title}</h3>
              <p className="mt-1 text-xs text-mute">아직 클픽 곡 DB에 없는 곡이에요. 곧 하이라이트를 준비할게요.</p>
            </>
          )}
        </div>
      </div>

      {work && track ? (
        <div className="mt-3 rounded-xl bg-ivory p-3">
          <p className="text-[11px] font-bold tracking-wider text-brass-deep">하이라이트</p>
          <p className="mt-0.5 text-[15px] font-semibold leading-snug text-velvet">{work.highlight_label}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink/85">“{work.one_line_note}”</p>
          <p className="mt-2 text-xs leading-relaxed text-mute">
            <span className="font-semibold text-ink/70">듣는 포인트 · </span>
            {work.highlight_cue_guide}
          </p>
          <div className="mt-3">
            <PlayButton track={track} queue={queue} size="md" />
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <PendingBadge />
        </div>
      )}
    </li>
  );
}
