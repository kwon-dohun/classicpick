import type { Metadata } from "next";
import { ComposerIndex } from "@/components/ComposerIndex";

export const metadata: Metadata = { title: "작곡가" };

export default function ComposersPage() {
  return <ComposerIndex />;
}
