import type { MetadataRoute } from "next";
import { getServerConcerts, isMockConcert } from "@/lib/server-catalog";
import { absoluteUrl, concertPath } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const concerts = (await getServerConcerts()).filter((c) => !isMockConcert(c));
  const now = new Date();
  return [
    { url: absoluteUrl("/"), lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/discover"), lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/my"), lastModified: now, changeFrequency: "monthly", priority: 0.3 },
    ...concerts.map((c) => ({
      url: absoluteUrl(concertPath(c.id)),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
