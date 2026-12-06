import { Disc3, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import type { Catalog } from "@/types/domain";

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="animate-rise rounded-3xl border border-dashed border-line bg-paper/70 px-6 py-12 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-sand text-velvet">
        {icon ?? <SearchX className="h-6 w-6" aria-hidden />}
      </div>
      <p className="font-display text-lg font-bold text-ink">{title}</p>
      {children && <div className="mt-2 text-sm leading-relaxed text-mute">{children}</div>}
    </div>
  );
}

export function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2" role="status" aria-live="polite" aria-label="공연 일정을 불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-3xl border border-line bg-paper p-4">
          <div className="flex gap-3.5">
            <div className="skeleton aspect-[3/4] w-[88px] rounded-xl" />
            <div className="flex-1 space-y-2.5 pt-1">
              <div className="skeleton h-4 w-16 rounded-full" />
              <div className="skeleton h-5 w-4/5 rounded" />
              <div className="skeleton h-4 w-1/2 rounded" />
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {[0, 1, 2].map((j) => (
              <div key={j} className="skeleton h-10 w-full rounded-xl" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadError({ message }: { message: string }) {
  return (
    <EmptyState icon={<Disc3 className="h-6 w-6" aria-hidden />} title="공연 정보를 불러오지 못했어요">
      잠시 후 다시 시도해 주세요.
      <p className="mt-2 text-xs text-mute/80">{message}</p>
    </EmptyState>
  );
}

/** 데이터 출처 안내: 목업이면 "데모 데이터", Supabase 실패 시 대체 사유 표시 */
export function DataSourceNote({ catalog }: { catalog: Catalog }) {
  if (catalog.source !== "mock") return null;
  return (
    <p className="mt-6 text-center text-[11px] leading-relaxed text-mute">
      <span className="mr-1.5 inline-block rounded-full bg-sand px-2 py-0.5 font-semibold text-brass-deep">데모 데이터</span>
      {catalog.fallbackReason
        ? `Supabase 조회에 실패해 목업 데이터로 보여드리고 있어요 (${catalog.fallbackReason})`
        : "Supabase 연결 전이라 목업 공연 12건으로 보여드리고 있어요. 공연·연주자·가격은 모두 가상의 값입니다."}
    </p>
  );
}
