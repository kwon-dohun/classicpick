import { redirect } from "next/navigation";

/** 일정이 홈(/)이 되었다. 기존 링크 호환용 */
export default function SchedulePage() {
  redirect("/");
}
