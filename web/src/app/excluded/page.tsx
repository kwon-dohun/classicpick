import type { Metadata } from "next";
import { ExcludedView } from "@/components/ExcludedView";

export const metadata: Metadata = { title: "제외된 공연", robots: { index: false } };

export default function ExcludedPage() {
  return <ExcludedView />;
}
