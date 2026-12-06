import type { Metadata } from "next";
import { MyList } from "@/components/MyList";

export const metadata: Metadata = { title: "내 공연 예습함" };

export default function MyPage() {
  return <MyList />;
}
