import type { Metadata } from "next";
import { SearchView } from "@/components/SearchView";

export const metadata: Metadata = { title: "검색" };

export default function SearchPage() {
  return <SearchView />;
}
