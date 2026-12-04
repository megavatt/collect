import sharp from "sharp";

const MAX_DIMENSION = 1600;
const QUALITY = 85;

export async function compressToWebp(
  input: Buffer,
  maxDimension: number = MAX_DIMENSION
): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize({
      width: maxDimension,
      height: maxDimension,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: QUALITY })
    .toBuffer();
}
