import type { MetadataRoute } from "next";
import { stories } from "@/ciurlionis";
import { links } from "@/links";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: "https://augustasarmalis.com/", lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: "https://augustasarmalis.com/christmas/", lastModified: now, changeFrequency: "yearly", priority: 0.7 },
    { url: "https://augustasarmalis.com/ciurlionis/", lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    ...stories.map((s) => ({ url: `https://augustasarmalis.com/ciurlionis/${s.slug}/`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 })),
    { url: "https://augustasarmalis.com/work/", lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    ...links.map((l) => ({ url: `https://augustasarmalis.com/${l.path}/`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
