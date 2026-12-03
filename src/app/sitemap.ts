import type { MetadataRoute } from "next";
import { CHAIN_IDS, chainPath } from "@/lib/chains";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const collections = await prisma.collection.findMany({
    select: { slug: true, updatedAt: true, chain: true },
    orderBy: { updatedAt: "desc" },
  });

  return [
    {
      url: SITE_URL,
      lastModified: collections[0]?.updatedAt ?? new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    ...CHAIN_IDS.map((id) => ({
      url: `${SITE_URL}${chainPath(id)}`,
      lastModified:
        collections.find((c) => c.chain === id)?.updatedAt ?? new Date(),
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    ...collections.map((c) => ({
      url: `${SITE_URL}/collections/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}