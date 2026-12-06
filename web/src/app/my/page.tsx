import type { Metadata } from "next";
import { MyList } from "@/components/MyList";

export const metadata: Metadata = { title: "저장한 공연" };

export default function MyPage() {
  return <MyList />;
}
