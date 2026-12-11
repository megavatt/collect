import sharp, { type Sharp, type TrimOptions } from "sharp";
import { VARIANT_WIDTHS } from "./image-variants";

const MAX_DIMENSION = 1600;
const QUALITY = 85;
const TRIM_THRESHOLD = 5;

async function hasTransparentCorner(source: Sharp): Promise<boolean> {
  const { width, height } = await source.metadata();
  if (!width || !height) return false;
  const corners = [
    { left: 0, top: 0 },
    { left: width - 1, top: 0 },
    { left: 0, top: height - 1 },
    { left: width - 1, top: height - 1 },
  ];
  for (const corner of corners) {
    const px = await source
      .clone()
      .extract({ ...corner, width: 1, height: 1 })
      .ensureAlpha()
      .raw()
      .toBuffer();
    if (px[3] === 0) return true;
  }
  return false;
}

export async function compressToWebp(
  input: Buffer,
  maxDimension: number = MAX_DIMENSION
): Promise<Buffer> {
  const source = sharp(input).rotate();
  const encode = (pipeline: Sharp) =>
    pipeline
      .resize({
        width: maxDimension,
        height: maxDimension,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: QUALITY })
      .toBuffer();

  // trim по умолчанию берёт фон из левого верхнего пикселя; если предмет
  // касается угла, а поля прозрачные — фоном нужно задать прозрачность
  let trimOptions: TrimOptions = { threshold: TRIM_THRESHOLD };
  try {
    const { hasAlpha } = await source.metadata();
    if (hasAlpha && (await hasTransparentCorner(source))) {
      trimOptions = { background: "transparent", threshold: TRIM_THRESHOLD };
    }
  } catch {
    // не удалось определить фон — сжимаем без trim
    return await encode(source);
  }

  try {
    return await encode(source.clone().trim(trimOptions));
  } catch {
    // trim бросает ошибку на полностью однородном изображении — сжимаем без него
    return await encode(source);
  }
}

export async function generateVariants(
  input: Buffer
): Promise<{ width: number; buffer: Buffer }[]> {
  const { width } = await sharp(input).metadata();
  if (!width) return [];
  const variants: { width: number; buffer: Buffer }[] = [];
  for (const target of VARIANT_WIDTHS) {
    if (width <= target) continue;
    const buffer = await sharp(input)
      .resize({ width: target })
      .webp({ quality: QUALITY })
      .toBuffer();
    variants.push({ width: target, buffer });
  }
  return variants;
}