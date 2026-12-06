"use client";

import { classicalVerdict } from "@/lib/classical";
import { useCatalog } from "@/lib/useCatalog";
import { formatYmd } from "@/lib/format";

/** 클래식 전용 기준에서 빠진 공연 점검용 목록 (잘못 빠진 공연을 찾아 기준을 고친다) */
export function ExcludedView() {
  const { catalog, loading } = useCatalog();
  if (loading || !catalog) return <p className="p-8 text-mute">불러오는 중…</p>;
  const hidden = catalog.hidden ?? [];
  const byWhy = new Map<string, typeof hidden>();
  for (const h of hidden) (byWhy.get(h.why.split(":")[0]) ?? byWhy.set(h.why.split(":")[0], []).get(h.why.split(":")[0])!).push(h);
  // 클래식 작곡가 곡 없이 제목 키워드만으로 포함된 공연 (잘못 들어온 게 없는지 점검)
  const byKeyword = catalog.concerts.map((c) => ({ c, why: classicalVerdict(c).why })).filter((x) => x.why.startsWith("클래식 키워드"));
  return (
    <div className="mx-auto max-w-3xl px-5 pb-16 pt-8">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-mute">Excluded · {hidden.length} / 포함 {catalog.concerts.length}</p>
      <h1 className="mt-1 font-display text-[48px] leading-none">제외된 공연</h1>
      <section className="mt-8">
        <h2 className="text-[15px] font-bold">포함됐지만 제목 키워드만이 근거 · {byKeyword.length}</h2>
        <ul className="mt-2 divide-y divide-line text-[13px]">
          {byKeyword.map(({ c, why }) => (
            <li key={c.id} className="py-2">
              <span className="font-mono text-[11px] text-mute">{formatYmd(c.concert_date)} · {why}</span>
              <br />
              {c.title}
            </li>
          ))}
        </ul>
      </section>
      {[...byWhy.entries()].map(([why, list]) => (
        <section key={why} className="mt-8">
          <h2 className="text-[15px] font-bold">{why} · {list.length}</h2>
          <ul className="mt-2 divide-y divide-line text-[13px]">
            {list.map(({ concert: c, why: w }) => (
              <li key={c.id} className="py-2">
                <span className="font-mono text-[11px] text-mute">{formatYmd(c.concert_date)} · {w}</span>
                <br />
                {c.title}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
