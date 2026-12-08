# Собирушка — заметки для агента

Каталог коллекционного мерча из сетей фастфуда («Вкусно — и точка», ROSTIC'S, Бургер Кинг, Додо Пицца) с админкой. Пользователь наполняет каталог сам через админку: свои коллекции и PNG-фото предметов.

## Стек

- Next.js 16 (App Router, TypeScript, Turbopack). В `next.config.ts` стоит `cacheComponents: false` — не включать обратно без необходимости.
- Prisma 6 + SQLite (`prisma/dev.db`), Bootstrap 5 + Bootstrap Icons. Tailwind нет.
- В Next 16 `params`, `searchParams`, `cookies()` асинхронные — всегда `await`.

## Команды

- `npm run dev` — дев-сервер, http://localhost:3000
- `npm run build` && `npm start` — прод-сборка и сервер
- `npm run lint` — ESLint
- `npm run db:push` — применить схему Prisma к базе
- `npm run db:seed` — ⚠️ см. раздел «Данные»

## Данные — важно

- Данные пользователя живут в `prisma/dev.db` и `uploads/` (оба в `.gitignore`, в git не попадают).
- **Не запускать `npm run db:seed` без явной просьбы**: он пересоздаёт предметы 9 сид-коллекций и откатывает ручные правки и фото пользователя. Коллекции, добавленные вручную, сид не трогает.
- Перед операциями с базой делать копию `prisma/dev.db`.

## Структура

- `prisma/schema.prisma` — модели Collection и Item (каскадное удаление, `position`, `isSecret`)
- `prisma/seed.ts` — стартовые данные + генерация SVG-плейсхолдеров в `public/img/seed/`
- `src/app/page.tsx` — каталог с фильтрами (серверный компонент, `searchParams`)
- `src/app/collections/[slug]/page.tsx` — страница коллекции
- `src/app/admin/*` — админка (защита в `admin/layout.tsx`), `src/app/login` — вход
- `src/app/api/admin/*` — login/logout, CRUD коллекций, загрузка файлов; `src/app/api/uploads/[name]` — раздача загрузок
- `src/lib/` — `prisma.ts` (singleton), `auth.ts` (cookie `collect_admin`, sha256 от `ADMIN_PASSWORD`), `chains.ts` и `format.ts` (справочники сетей/статусов), `collection-input.ts` (валидация API), `placeholder.ts`, `slug.ts`
- `src/components/` — CollectionCard, Filters, ItemGrid (модальный просмотр), `admin/CollectionForm`

## Конвенции

- Картинки показываются целиком: `object-fit: contain`, без обрезки краёв — требование пользователя, не менять на `cover`.
- Права админа — только флаг `User.isAdmin` в БД, выставляется вручную правкой базы. Парольного входа в админку и подтверждения прав на сайте нет; на публичных страницах (включая /login и кабинет) не должно быть упоминаний админки. Вход в админку — по прямому адресу `/admin`.
- Загрузки хранятся в `uploads/` в корне проекта и раздаются через `/api/uploads/...` (не через `public/` — работает и в прод-сборке).
- Сети и статусы — строковые справочники в `src/lib/chains.ts` / `src/lib/format.ts`; новые значения добавлять туда.
- Язык интерфейса и общения с пользователем — русский.
- Пользователь явно просит задавать уточняющие вопросы и предлагать, как сделать лучше, даже если задача описана подробно. Если видишь неоднозначность или улучшение — обязательно спрашивай (с рекомендованным вариантом), а не молча делай по-своему.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->