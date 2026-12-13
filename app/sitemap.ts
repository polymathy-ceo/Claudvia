import type { MetadataRoute } from "next";
import { documentation } from "@/content/docs";
import { listPublishedUpdates } from "@/lib/updates-store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://claudvia.vercel.app";

  const staticPages = [
    "",
    "/about",
    "/founder",
    "/ecosystem",
    "/updates",
    "/docs",
    "/contact",
    "/privacy",
    "/terms",
  ];

  // Only published announcements are exposed in the public sitemap.
  const publishedUpdates = await listPublishedUpdates();

  const staticEntries: MetadataRoute.Sitemap = staticPages.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority: path === "" ? 1 : 0.7,
  }));

  const documentationEntries: MetadataRoute.Sitemap = documentation.map(
    (doc) => ({
      url: `${baseUrl}/docs/${doc.slug}`,
      changeFrequency: "monthly",
      priority: 0.5,
    })
  );

  const updateEntries: MetadataRoute.Sitemap = publishedUpdates.map(
    (update) => ({
      url: `${baseUrl}/updates/${encodeURIComponent(update.slug)}`,
      lastModified: new Date(
        update.publishedAt ?? update.updatedAt
      ),
      changeFrequency: "monthly",
      priority: 0.6,
    })
  );

  return [
    ...staticEntries,
    ...documentationEntries,
    ...updateEntries,
  ];
}
