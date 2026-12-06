import { safeUrl } from "@/lib/format";
import { concertDescription } from "@/lib/seo";
import { absoluteUrl, concertPath } from "@/lib/site";
import type { Concert } from "@/types/domain";

// 주소를 알고 있는 공연장 (그 밖의 공연장은 지역명만 표기) (Google 이벤트 리치결과는 location.address 를 요구)
const VENUE_ADDRESS: { match: string; street: string }[] = [
  { match: "예술의전당", street: "남부순환로 2406 (서초동)" },
  { match: "롯데콘서트홀", street: "올림픽로 300 (신천동)" },
];

const GROUP_RE = /(오케스트라|필하모닉|필하모니|심포니|합창단|앙상블|콰르텟|사중주|챔버|Orchestra|Philharmonic|Symphony|Choir|Ensemble|Quartet)/i;

export function buildMusicEventJsonLd(c: Concert): Record<string, unknown> {
  const venue = VENUE_ADDRESS.find((v) => c.venue.includes(v.match));
  const works = c.programs.filter((p) => p.work).map((p) => p.work!);
  const url = absoluteUrl(concertPath(c.id));
  const offers = c.booking_links
    .map((b) => ({ provider: b.provider, href: safeUrl(b.url) }))
    .filter((b): b is { provider: string; href: string } => b.href !== null)
    .map((b) => ({ "@type": "Offer", url: b.href, availability: "https://schema.org/InStock", seller: { "@type": "Organization", name: b.provider } }));

  const ld: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "MusicEvent",
    name: c.title,
    description: concertDescription(c),
    url,
    startDate: c.concert_date,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    inLanguage: "ko",
    location: {
      "@type": "MusicVenue",
      name: c.venue,
      address: {
        "@type": "PostalAddress",
        addressCountry: "KR",
        ...(c.region ? { addressRegion: c.region, addressLocality: c.region } : {}),
        ...(venue ? { streetAddress: venue.street } : {}),
      },
    },
    image: [absoluteUrl(`${concertPath(c.id)}/opengraph-image`)],
  };
  if (c.run_end_date) ld.endDate = c.run_end_date;
  if (c.performers.length) {
    ld.performer = c.performers.map((p) => ({
      "@type": GROUP_RE.test(p.name) ? "PerformingGroup" : "Person",
      name: p.name,
    }));
  }
  if (works.length) {
    ld.workPerformed = works.map((w) => ({
      "@type": "MusicComposition",
      name: w.title_ko,
      alternateName: w.title_en,
      composer: { "@type": "Person", name: w.composer_ko, alternateName: w.composer_en },
    }));
  }
  if (offers.length) ld.offers = offers;
  return ld;
}

/** JSON 안의 "<" 를 이스케이프해 </script> 조기 종료(XSS)를 막는다 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/[\u2028\u2029]/g, (ch) => (ch === "\u2028" ? "\\u2028" : "\\u2029"));
}

export function ConcertJsonLd({ concert }: { concert: Concert }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildMusicEventJsonLd(concert)) }} />;
}
