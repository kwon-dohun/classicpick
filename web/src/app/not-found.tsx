import Link from "next/link";
import { EmptyState } from "@/components/StateViews";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-10">
      <EmptyState title="페이지를 찾을 수 없어요">
        주소가 바뀌었거나 없는 페이지예요.
        <div className="mt-4">
          <Link href="/" className="inline-flex h-10 items-center rounded-full bg-velvet px-5 text-sm font-semibold text-ivory">
            공연 일정으로 돌아가기
          </Link>
        </div>
      </EmptyState>
    </div>
  );
}
