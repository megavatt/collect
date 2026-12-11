export const VARIANT_WIDTHS = [400, 800] as const;

export const COVER_SIZES =
  "(min-width: 992px) 33vw, (min-width: 768px) 50vw, 100vw";
export const ITEM_SIZES =
  "(min-width: 992px) 25vw, (min-width: 768px) 33vw, 50vw";
export const COLLECTION_COVER_SIZES = "(min-width: 992px) 40vw, 100vw";

const UPLOAD_WEBP = /^\/api\/uploads\/([A-Za-z0-9._-]+)\.webp$/;

export function variantPath(image: string, width: number): string | null {
  const m = UPLOAD_WEBP.exec(image);
  if (!m) return null;
  return `/api/uploads/${m[1]}-${width}.webp`;
}

export function srcSetFor(image: string): string | undefined {
  const candidates: string[] = [];
  for (const width of VARIANT_WIDTHS) {
    const url = variantPath(image, width);
    if (url) candidates.push(`${url} ${width}w`);
  }
  if (candidates.length === 0) return undefined;
  candidates.push(`${image} 1600w`);
  return candidates.join(", ");
}