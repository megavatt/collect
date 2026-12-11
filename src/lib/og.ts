import type { Metadata } from "next";
import { SITE_NAME, absoluteUrl } from "@/lib/site";

interface ShareCandidate {
  coverImage: string;
  status: string;
  startDate: Date;
}

export function pickShareImage(collections: ShareCandidate[]): string | null {
  const active = collections
    .filter((c) => c.status === "active")
    .sort((a, b) => b.startDate.getTime() - a.startDate.getTime())[0];
  const cover = (active ?? collections[0])?.coverImage;
  return cover ? absoluteUrl(cover) : null;
}

export function socialMeta({
  title,
  description,
  url,
  image,
  type = "website",
}: {
  title: string;
  description: string;
  url: string;
  image: string | { url: string; width: number; height: number } | null;
  type?: "website" | "article";
}): Pick<Metadata, "openGraph" | "twitter"> {
  const imageUrl = typeof image === "string" ? image : (image?.url ?? null);
  return {
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: "ru_RU",
      title,
      description,
      url,
      images: image ? [image] : [],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: imageUrl ? [imageUrl] : [],
    },
  };
}