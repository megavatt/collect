// Смоук-тест плашки «Редкий» на копии prisma/dev.db (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-rarity.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-rarity.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-rarity.db";

const { prisma } = await import("../src/lib/prisma");
const { getRareItemIds } = await import("../src/lib/collect");

const stamp = Date.now();
const userPrefix = `smoke-rarity-${stamp}-u`;
const slugPrefix = `smoke-rarity-${stamp}-`;

async function makeCollection(slug: string, itemCount: number) {
  const base = await prisma.collection.findFirst();
  assert.ok(base, "нужна хотя бы одна коллекция в базе");
  return prisma.collection.create({
    data: {
      slug: `${slugPrefix}${slug}`,
      title: `SMOKE rarity ${slug}`,
      chain: base.chain,
      description: "",
      coverImage: base.coverImage,
      startDate: new Date(),
      items: {
        create: Array.from({ length: itemCount }, (_, i) => ({
          name: `Предмет ${i + 1}`,
          description: "",
          image: base.coverImage,
          position: i,
        })),
      },
    },
    include: { items: { orderBy: { position: "asc" } } },
  });
}

try {
  const users: { id: string }[] = [];
  for (let i = 0; i < 12; i++) {
    users.push(
      await prisma.user.create({
        data: { provider: "smoke", providerId: `${userPrefix}${i}` },
      })
    );
  }

  async function mark(
    itemId: string,
    userIdxs: number[],
    flags: { have?: boolean; trade?: boolean; want?: boolean }
  ) {
    for (const i of userIdxs) {
      await prisma.userItem.create({
        data: { itemId, userId: users[i].id, ...flags },
      });
    }
  }
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);

  // Основная коллекция: 12 предметов → лимит 2 плашки.
  // A: 7 ищут / 0 есть → индекс 7 (плашка)
  // B: 6 ищут / 0 есть → индекс 6 (плашка)
  // C: 6 ищут / 6 есть → индекс < 1 (популярный, не редкий)
  // D: 4 ищут → не проходит минимум ищущих
  // E: 5 ищут / 0 есть → индекс 5, но лимит 2 отсекает третий
  const main = await makeCollection("main", 12);
  const [a, b, c, d, e] = main.items;
  await mark(a.id, range(0, 6), { want: true });
  await mark(b.id, range(0, 5), { want: true });
  await mark(c.id, range(0, 5), { want: true });
  await mark(c.id, range(6, 11), { have: true });
  await mark(d.id, range(0, 3), { want: true });
  await mark(e.id, range(7, 11), { want: true });

  const rareMain = await getRareItemIds(main.id, main.items.length);
  assert.deepEqual(rareMain, [a.id, b.id], "ожидались A и B по индексу");

  // Защита от малых выборок: 9 участников < 10, хотя предмет ищут 5
  const guard = await makeCollection("guard", 6);
  await mark(guard.items[0].id, range(0, 4), { want: true });
  await mark(guard.items[1].id, range(5, 8), { have: true });
  const rareGuard = await getRareItemIds(guard.id, guard.items.length);
  assert.deepEqual(rareGuard, [], "при 9 участниках плашек быть не должно");

  // Минимальный лимит: 4 предмета → max(1, 0) = 1 плашка, побеждает больший индекс
  const cap = await makeCollection("cap", 4);
  await mark(cap.items[0].id, range(0, 5), { want: true });
  await mark(cap.items[1].id, range(6, 10), { want: true });
  const rareCap = await getRareItemIds(cap.id, cap.items.length);
  assert.deepEqual(rareCap, [cap.items[0].id], "для 4 предметов — одна плашка");

  await prisma.collection.deleteMany({
    where: { slug: { startsWith: slugPrefix } },
  });
  await prisma.user.deleteMany({
    where: { providerId: { startsWith: userPrefix } },
  });

  console.log(
    "SMOKE OK: редкость спрос/предложение, минимумы 3/5/10, лимит 1 на 6 предметов"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}
