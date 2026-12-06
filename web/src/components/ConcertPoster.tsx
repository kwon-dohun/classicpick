import { Poster } from "@/components/Poster";
import { posterProps } from "@/lib/concert";
import type { Concert } from "@/types/domain";

export function ConcertPoster({ concert, className = "" }: { concert: Concert; className?: string }) {
  return <Poster {...posterProps(concert)} className={className} />;
}
