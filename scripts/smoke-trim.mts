// Смоук-тест сжатия картинок со срезкой пустых полей (src/lib/image.ts).
// Запуск: npx tsx scripts/smoke-trim.mts
import assert from "node:assert/strict";
import sharp from "sharp";
import { compressToWebp } from "../src/lib/image";

async function canvas(
  width: number,
  height: number,
  background: { r: number; g: number; b: number; alpha: number },
  rect?: { w: number; h: number; left: number; top: number; color: string }
): Promise<Buffer> {
  let img = sharp({
    create: { width, height, channels: 4, background },
  });
  if (rect) {
    const patch = await sharp({
      create: {
        width: rect.w,
        height: rect.h,
        channels: 4,
        background: rect.color,
      },
    })
      .png()
      .toBuffer();
    img = img.composite([{ input: patch, left: rect.left, top: rect.top }]);
  }
  return img.png().toBuffer();
}

const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
const white = { r: 255, g: 255, b: 255, alpha: 1 };

// 1. Прозрачные поля вокруг предмета срезаются до самого предмета
{
  const input = await canvas(400, 300, transparent, {
    w: 100,
    h: 80,
    left: 50,
    top: 60,
    color: "#cc220080",
  });
  const out = await sharp(await compressToWebp(input)).metadata();
  assert.equal(out.width, 100, "ширина после trim прозрачных полей");
  assert.equal(out.height, 80, "высота после trim прозрачных полей");
  assert.equal(out.hasAlpha, true, "полупрозрачность сохраняется");
}

// 2. Однородные белые поля тоже срезаются
{
  const input = await canvas(300, 200, white, {
    w: 60,
    h: 40,
    left: 100,
    top: 80,
    color: "#101010",
  });
  const out = await sharp(await compressToWebp(input)).metadata();
  assert.equal(out.width, 60);
  assert.equal(out.height, 40);
}

// 3. Предмет вплотную к краю: срезаются только пустые стороны
{
  const input = await canvas(200, 200, transparent, {
    w: 80,
    h: 120,
    left: 0,
    top: 0,
    color: "#00aa44",
  });
  const out = await sharp(await compressToWebp(input)).metadata();
  assert.equal(out.width, 80);
  assert.equal(out.height, 120);
}

// 4. Полностью однородная картинка не ломает загрузку (fallback без trim)
{
  const input = await canvas(100, 100, transparent);
  const out = await sharp(await compressToWebp(input)).metadata();
  assert.equal(out.width, 100);
  assert.equal(out.height, 100);
}

// 5. Неоднородный фон (шум) не трогается
{
  const w = 200;
  const h = 150;
  const raw = Buffer.alloc(w * h * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = Math.floor(Math.random() * 256);
  const input = await sharp(raw, { raw: { width: w, height: h, channels: 3 } })
    .png()
    .toBuffer();
  const out = await sharp(await compressToWebp(input)).metadata();
  assert.equal(out.width, w);
  assert.equal(out.height, h);
}

// 6. Большая картинка: сначала trim, потом ограничение 1600px
{
  const input = await canvas(2400, 1800, transparent, {
    w: 2000,
    h: 1000,
    left: 200,
    top: 400,
    color: "#3355cc",
  });
  const out = await sharp(await compressToWebp(input)).metadata();
  assert.equal(out.width, 1600);
  assert.equal(out.height, 800);
}

console.log("smoke-trim: все 6 проверок прошли");