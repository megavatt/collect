// Смоук-тест автоистечения предложений обмена без ответа через 7 дней
// на копии prisma/dev.db (данные пользователя не трогаются).
// Запуск: npx tsx --env-file=.env scripts/smoke-exchange-expiry.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-exchange-expiry.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-exchange-expiry.db";

const { prisma } = await import("../src/lib/prisma");
const { encryptContact } = await import("../src/lib/crypto");
const {
  getExchangeCards,
  getArchivedExchanges,
  getIncomingPendingCount,
  findOpenExchangeBetween,
  getPartners,
} = await import("../src/lib/exchanges");
const { default: AdminExchangesPage } = await import(
  "../src/app/admin/exchanges/page"
);

try {
  // Коллекции без отметок реальных пользователей — подбор зависит только
  // от смоук-данных
  const candidates = await prisma.collection.findMany({
    where: { NOT: { items: { some: { marks: { some: {} } } } } },
    include: {
      items: { take: 1, orderBy: { position: "asc" } },
      _count: { select: { items: true } },
    },
  });
  const usable = candidates.filter((c) => c._count.items >= 1);
  assert.ok(usable.length >= 4, "нужны 4 коллекции с предметами без отметок");
  const [col1, col2, col3, col4] = usable;

  const stamp = Date.now();
  const mkUser = (tag: string) =>
    prisma.user.create({
      data: {
        provider: "smoke",
        providerId: `exp-${tag}-${stamp}`,
        nickname: `exp-${tag}-${stamp}`,
        city: "Москва",
        contactEnc: encryptContact(`@smoke_exp_${tag}`),
      },
    });
  const [userA, userB] = await Promise.all([mkUser("a"), mkUser("b")]);
  await prisma.userItem.createMany({
    data: [
      { userId: userB.id, itemId: col1.items[0].id, want: true },
      { userId: userB.id, itemId: col2.items[0].id, want: true },
      { userId: userB.id, itemId: col4.items[0].id, want: true },
    ],
  });

  const base = { fromUserId: userA.id, toUserId: userB.id };
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  // Истёкшее без ответа предложение (8 дней), предложение 4-дневной давности
  // (ещё активно: окно 7 дней), свежее предложение (1 час) и принятый обмен
  // с закрытым окном контакта (принят 3.5 дня назад, окно контакта 3 дня)
  const oldPending = await prisma.exchange.create({
    data: {
      ...base,
      collectionId: col1.id,
      status: "pending",
      createdAt: new Date(now - 8 * day),
    },
  });
  const midPending = await prisma.exchange.create({
    data: {
      ...base,
      collectionId: col4.id,
      status: "pending",
      createdAt: new Date(now - 4 * day),
    },
  });
  const freshPending = await prisma.exchange.create({
    data: {
      ...base,
      collectionId: col2.id,
      status: "pending",
      createdAt: new Date(now - 60 * 60 * 1000),
    },
  });
  const oldAccepted = await prisma.exchange.create({
    data: {
      ...base,
      collectionId: col3.id,
      status: "accepted",
      createdAt: new Date(now - 4 * day),
      acceptedAt: new Date(now - 3.5 * day),
    },
  });

  // Истёкшее предложение исчезает из входящих/исходящих, остальные остаются
  // (сортировка pending по createdAt desc: свежее, затем 4-дневной давности)
  const incoming = await getExchangeCards(userB.id, "incoming");
  assert.deepEqual(
    incoming.map((c) => c.id),
    [freshPending.id, midPending.id],
    "во входящих свежее и 4-дневной давности, истёкшего нет"
  );
  const outgoing = await getExchangeCards(userA.id, "outgoing");
  assert.deepEqual(
    outgoing.map((c) => c.id),
    [freshPending.id, midPending.id],
    "в исходящих свежее и 4-дневной давности, истёкшего нет"
  );
  assert.equal(
    await getIncomingPendingCount(userB.id),
    2,
    "счётчик входящих не считает истёкшее"
  );

  // Истёкшее предложение не блокирует повторное, активное — блокирует
  assert.equal(
    await findOpenExchangeBetween(userA.id, userB.id, col1.id),
    null,
    "истёкшее предложение разблокирует повторное"
  );
  const open = await findOpenExchangeBetween(userA.id, userB.id, col2.id);
  assert.equal(open?.id, freshPending.id, "свежее предложение блокирует");
  assert.equal(
    (await findOpenExchangeBetween(userA.id, userB.id, col4.id))?.id,
    midPending.id,
    "4-дневной давности предложение ещё активно (окно 7 дней)"
  );
  assert.equal(
    await findOpenExchangeBetween(userA.id, userB.id, col3.id),
    null,
    "принятый с закрытым окном не блокирует"
  );

  // Архив: истёкшее без ответа и принятый с закрытым окном, сортировка
  // по дате события (принят 3.5 дня назад — выше, чем создан 8 дней назад)
  const archiveA = await getArchivedExchanges(userA.id);
  assert.deepEqual(
    archiveA.map((a) => a.id),
    [oldAccepted.id, oldPending.id],
    "архив отсортирован по дате события"
  );
  const archivedPending = archiveA.find((a) => a.id === oldPending.id)!;
  assert.equal(archivedPending.unanswered, true);
  assert.equal(archivedPending.acceptedAt, null);
  assert.equal(archivedPending.completed, false);
  assert.equal(archivedPending.direction, "outgoing");
  assert.equal(archivedPending.createdAt.getTime(), now - 8 * day);
  const archivedAccepted = archiveA.find((a) => a.id === oldAccepted.id)!;
  assert.equal(archivedAccepted.unanswered, false);
  assert.ok(archivedAccepted.acceptedAt);

  const archiveB = await getArchivedExchanges(userB.id);
  assert.deepEqual(
    archiveB.map((a) => a.id).sort(),
    [oldAccepted.id, oldPending.id].sort(),
    "архив получателя содержит те же обмены"
  );
  assert.equal(
    archiveB.find((a) => a.id === oldPending.id)?.direction,
    "incoming"
  );

  // Подбор: истёкшее предложение не занимает состояние партнёра
  const partners1 = await getPartners(userA.id, col1.id);
  assert.equal(
    partners1.find((p) => p.user.id === userB.id)?.exchangeState,
    "none",
    "истёкшее предложение не блокирует подбор"
  );
  const partners2 = await getPartners(userA.id, col2.id);
  assert.equal(
    partners2.find((p) => p.user.id === userB.id)?.exchangeState,
    "outgoing",
    "свежее предложение видно в подборе"
  );
  const partners4 = await getPartners(userA.id, col4.id);
  assert.equal(
    partners4.find((p) => p.user.id === userB.id)?.exchangeState,
    "outgoing",
    "4-дневной давности предложение видно в подборе"
  );

  // Дашборд админа: истёкшее без ответа — «Истёк», свежее — «Ожидает ответа»
  const element = (await AdminExchangesPage()) as unknown as {
    props: { rows: { id: string; state: string }[] };
  };
  const byId = new Map(element.props.rows.map((r) => [r.id, r.state]));
  assert.equal(byId.get(oldPending.id), "expired");
  assert.equal(byId.get(freshPending.id), "pending");
  assert.equal(byId.get(midPending.id), "pending");
  assert.equal(byId.get(oldAccepted.id), "expired");

  console.log(
    "SMOKE OK: автоистечение предложений — списки, архив, подбор, блокировка, дашборд"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}