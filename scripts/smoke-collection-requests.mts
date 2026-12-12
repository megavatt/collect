// Смоук-тест запросов на добавление коллекции: валидация формы, лимит,
// обработка в админке (уведомления), дашборд /admin/requests и гостевое
// превью обменов (ники скрыты). Запуск на копии prisma/dev.db — данные
// пользователя не трогаются.
// Запуск: npx tsx --env-file=.env scripts/smoke-collection-requests.mts
import assert from "node:assert/strict";
import { copyFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const scratch = resolve(root, "prisma", "smoke-collection-requests.db");
copyFileSync(resolve(root, "prisma", "dev.db"), scratch);
process.env.DATABASE_URL = "file:./smoke-collection-requests.db";

const { prisma } = await import("../src/lib/prisma");
const { parseCollectionRequestBody, MAX_OPEN_REQUESTS } = await import(
  "../src/lib/collection-request-input"
);
const { countOpenRequests, resolveCollectionRequest } = await import(
  "../src/lib/collection-requests"
);
const { getGuestExchangePreview } = await import("../src/lib/exchanges");
const { default: AdminRequestsPage } = await import(
  "../src/app/admin/requests/page"
);

interface Row {
  id: string;
  title: string;
  sourceUrl: string;
  nickname: string;
  status: string;
  collectionSlug: string | null;
  declineReason: string | null;
}

try {
  // Валидация формы
  assert.equal(parseCollectionRequestBody(null).ok, false);
  assert.equal(
    parseCollectionRequestBody({ title: "", sourceUrl: "https://x.ru" }).ok,
    false
  );
  assert.equal(
    parseCollectionRequestBody({ title: "Шары", sourceUrl: "" }).ok,
    false
  );
  assert.equal(
    parseCollectionRequestBody({ title: "Шары", sourceUrl: "не ссылка" }).ok,
    false
  );
  assert.equal(
    parseCollectionRequestBody({ title: "Шары", sourceUrl: "ftp://x.ru" }).ok,
    false
  );
  const parsed = parseCollectionRequestBody({
    title: "  Снежные шары  ",
    sourceUrl: " https://example.com/news ",
  });
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.data.title, "Снежные шары");
    assert.equal(parsed.data.sourceUrl, "https://example.com/news");
  }

  const stamp = Date.now();
  const user = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `req-${stamp}`,
      nickname: `req-user-${stamp}`,
      city: "Москва",
    },
  });
  const collection = await prisma.collection.create({
    data: {
      slug: `smoke-req-${stamp}`,
      title: `Смоук-коллекция ${stamp}`,
      chain: "vkusno-i-tochka",
      description: "",
      coverImage: "",
      startDate: new Date(),
    },
  });

  // Лимит открытых запросов
  const requests = [];
  for (let i = 0; i < MAX_OPEN_REQUESTS; i++) {
    requests.push(
      await prisma.collectionRequest.create({
        data: {
          userId: user.id,
          title: `Запрос ${i}`,
          sourceUrl: "https://example.com/news",
        },
      })
    );
  }
  assert.equal(await countOpenRequests(user.id), MAX_OPEN_REQUESTS);

  // «Добавлена»: статус, привязка коллекции, уведомление со ссылкой
  const added = await resolveCollectionRequest(requests[0].id, {
    type: "added",
    collectionId: collection.id,
  });
  assert.equal(added.ok, true);
  const addedRow = await prisma.collectionRequest.findUnique({
    where: { id: requests[0].id },
  });
  assert.equal(addedRow?.status, "added");
  assert.equal(addedRow?.collectionId, collection.id);
  const addedNote = await prisma.notification.findFirst({
    where: { userId: user.id, kind: "collection_request_added" },
  });
  assert.ok(addedNote);
  assert.equal(
    addedNote.text,
    `Запрошенная коллекция «Запрос 0» добавлена на сайт администратором`
  );
  assert.equal(addedNote.link, `/collections/${collection.slug}`);

  // Повторная обработка и несуществующая коллекция
  const again = await resolveCollectionRequest(requests[0].id, {
    type: "declined",
    reason: null,
  });
  assert.equal(again.ok, false);
  if (!again.ok) assert.equal(again.status, 409);
  const noCollection = await resolveCollectionRequest(requests[1].id, {
    type: "added",
    collectionId: "no-such-id",
  });
  assert.equal(noCollection.ok, false);
  if (!noCollection.ok) assert.equal(noCollection.status, 404);

  // «Отклонена» с причиной — уведомление с причиной
  const declined = await resolveCollectionRequest(requests[1].id, {
    type: "declined",
    reason: "Акция ещё не началась",
  });
  assert.equal(declined.ok, true);
  const declinedNote = await prisma.notification.findFirst({
    where: { userId: user.id, kind: "collection_request_declined" },
  });
  assert.ok(declinedNote);
  assert.ok(declinedNote.text.includes("отклонён администратором"));
  assert.ok(declinedNote.text.includes("Акция ещё не началась"));
  assert.equal(declinedNote.link, "/request-collection");
  assert.equal(await countOpenRequests(user.id), MAX_OPEN_REQUESTS - 2);

  // Дашборд админки
  const element = (await AdminRequestsPage()) as unknown as {
    props: { rows: Row[]; collections: { id: string; title: string }[] };
  };
  const byId = new Map(element.props.rows.map((r) => [r.id, r]));
  assert.equal(byId.get(requests[0].id)?.status, "added");
  assert.equal(byId.get(requests[0].id)?.collectionSlug, collection.slug);
  assert.equal(byId.get(requests[1].id)?.status, "declined");
  assert.equal(byId.get(requests[1].id)?.declineReason, "Акция ещё не началась");
  assert.equal(byId.get(requests[2].id)?.status, "new");
  assert.equal(byId.get(requests[2].id)?.nickname, user.nickname);
  assert.ok(
    element.props.collections.some((c) => c.id === collection.id),
    "коллекция есть в списке для выбора"
  );

  // Гостевое превью: чистим отметки в копии, создаём свою активную коллекцию
  await prisma.userItem.deleteMany({});
  const item = await prisma.item.create({
    data: {
      collectionId: collection.id,
      name: "Смоук-предмет",
      description: "",
      image: "",
    },
  });
  const guestPartner = await prisma.user.create({
    data: {
      provider: "smoke",
      providerId: `req-partner-${stamp}`,
      nickname: `secret-nick-${stamp}`,
      city: "Казань",
      contactEnc: "smoke-contact",
    },
  });
  await prisma.userItem.create({
    data: { userId: guestPartner.id, itemId: item.id, status: "want" },
  });

  const preview = await getGuestExchangePreview();
  assert.equal(preview.collectionTitle, collection.title);
  assert.equal(preview.partners.length, 1);
  const p = preview.partners[0];
  assert.equal(p.user.nickname, "Участник");
  assert.equal(p.user.avatar, null);
  assert.ok(p.user.id.startsWith("guest-"));
  assert.equal(p.user.city, "Казань");
  assert.equal(p.wants.length, 1);
  assert.ok(
    !JSON.stringify(preview).includes(guestPartner.nickname!),
    "реальный ник не попадает в данные превью"
  );

  await prisma.userItem.deleteMany({});
  const empty = await getGuestExchangePreview();
  assert.equal(empty.collectionTitle, null);
  assert.equal(empty.partners.length, 0);

  console.log(
    "SMOKE OK: запросы коллекций — валидация, лимит, добавлена/отклонена, уведомления, дашборд, гостевое превью без ников"
  );
} finally {
  await prisma.$disconnect();
  rmSync(scratch, { force: true });
}