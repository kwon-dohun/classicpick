import type { Metadata } from "next";
import { ComposerDetail } from "@/components/ComposerDetail";
import { composerBySlug, COMPOSERS } from "@/lib/composers";

export const generateStaticParams = () => COMPOSERS.map((c) => ({ slug: c.slug }));
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = composerBySlug((await params).slug);
  return { title: c ? `${c.name_ko} (${c.name_en}) 공연` : "작곡가" };
}

export default async function ComposerPage({ params }: { params: Promise<{ slug: string }> }) {
  return <ComposerDetail slug={(await params).slug} />;
}
