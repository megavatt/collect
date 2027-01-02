import type { MetadataRoute } from "next";
import { CHAIN_IDS, chainPath } from "@/lib/chains";
import { prisma } from "@/lib/prisma";
import { SITE_URL, absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const collections = await prisma.collection.findMany({
    select: {
      slug: true,
      updatedAt: true,
      chain: true,
      status: true,
      coverImage: true,
      items: {
        select: { slug: true, image: true, imageBack: true },
        orderBy: { position: "asc" },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const active = collections.filter((c) => c.status === "active");

  return [
    {
      url: SITE_URL,
      lastModified: collections[0]?.updatedAt ?? new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/active`,
      lastModified: active[0]?.updatedAt ?? new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...["privacy", "rules", "terms"].map((page) => ({
      url: `${SITE_URL}/${page}`,
      lastModified: new Date("2026-12-12"),
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
    ...CHAIN_IDS.map((id) => ({
      url: `${SITE_URL}${chainPath(id)}`,
      lastModified:
        collections.find((c) => c.chain === id)?.updatedAt ?? new Date(),
      changeFrequency: "daily" as const,
      priority: 0.9,
      images: collections
        .filter((c) => c.chain === id)
        .map((c) => absoluteUrl(c.coverImage)),
    })),
    ...collections.map((c) => ({
      url: `${SITE_URL}/collections/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: [
        absoluteUrl(c.coverImage),
        ...c.items.flatMap((it) =>
          it.imageBack
            ? [absoluteUrl(it.image), absoluteUrl(it.imageBack)]
            : [absoluteUrl(it.image)]
        ),
      ],
    })),
    ...collections.flatMap((c) =>
      c.items
        .filter((it) => it.slug)
        .map((it) => ({
          url: `${SITE_URL}/collections/${c.slug}/${it.slug}`,
          lastModified: c.updatedAt,
          changeFrequency: "weekly" as const,
          priority: 0.6,
          images: it.imageBack
            ? [absoluteUrl(it.image), absoluteUrl(it.imageBack)]
            : [absoluteUrl(it.image)],
        }))
    ),
  ];
}