import type { DdayInfo } from "@/lib/format";

const STYLE: Record<DdayInfo["kind"], string> = {
  upcoming: "bg-velvet text-ivory",
  today: "bg-brass text-stage",
  running: "bg-brass/90 text-stage",
  past: "bg-sand text-mute",
};

export function DdayChip({ info, className = "" }: { info: DdayInfo; className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums tracking-wide ${STYLE[info.kind]} ${className}`}
    >
      {info.label}
    </span>
  );
}
