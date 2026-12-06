"use client";

import { Check, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

/** 아래에서 올라오는 시트 (스프링 모션). 배경 탭·Esc·닫기 버튼으로 닫힌다 */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="닫기" onClick={onClose} className="sheet-backdrop absolute inset-0 cursor-default bg-black/45" />
      <div className="sheet-panel absolute inset-x-0 bottom-0 mx-auto max-h-[82svh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[28px] bg-paper pb-[calc(env(safe-area-inset-bottom)+12px)]">
        <div className="sticky top-0 z-10 bg-paper px-5 pb-1 pt-3">
          <div className="mx-auto h-1 w-10 rounded-full bg-line" aria-hidden />
          <div className="mt-3 flex items-center justify-between">
            <h2 className="text-[20px] font-extrabold tracking-tight text-ink">{title}</h2>
            <button type="button" onClick={onClose} aria-label="닫기" className="press -mr-2 flex h-11 w-11 items-center justify-center rounded-full text-faint hover:bg-sand">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
        <div className="px-3 pb-2 pt-1">{children}</div>
      </div>
    </div>
  );
}

export function OptionRow({ label, count, selected, onClick }: { label: string; count?: number; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`press flex min-h-[52px] w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-[16px] ${
        selected ? "bg-rose font-bold text-velvet" : "font-medium text-ink hover:bg-ivory"
      }`}
    >
      <span className="min-w-0 truncate">{label}</span>
      <span className="flex shrink-0 items-center gap-2">
        {count !== undefined && <span className={`text-[13px] tabular-nums ${selected ? "text-velvet/70" : "text-faint"}`}>{count}</span>}
        {selected && <Check className="h-[18px] w-[18px]" aria-hidden />}
      </span>
    </button>
  );
}
