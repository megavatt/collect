import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import { CHAINS, ChainId } from "../src/lib/chains";

const prisma = new PrismaClient();

const IMG_DIR = path.join(process.cwd(), "public", "img", "seed");

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrap(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (line && (line + " " + w).length > maxChars) {
      lines.push(line);
      line = w;
    } else {
      line = line ? line + " " + w : w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const EMOJI_FONT =
  "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";

function coverSvg(chain: ChainId, emoji: string, title: string): string {
  const c = CHAINS[chain];
  const lines = wrap(title, 24);
  const titleY = 350 - ((lines.length - 1) * 44) / 2;
  const titleText = lines
    .map(
      (l, i) =>
        `<text x="400" y="${titleY + i * 44}" text-anchor="middle" font-family="Arial,'Segoe UI',sans-serif" font-size="34" font-weight="700" fill="#ffffff">${esc(l)}</text>`
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${c.color}"/><stop offset="1" stop-color="${c.dark}"/>
</linearGradient></defs>
<rect width="800" height="500" fill="url(#g)"/>
<circle cx="90" cy="70" r="130" fill="#ffffff" opacity="0.07"/>
<circle cx="720" cy="430" r="170" fill="#ffffff" opacity="0.07"/>
<circle cx="690" cy="80" r="60" fill="#ffffff" opacity="0.09"/>
<text x="40" y="52" font-family="Arial,'Segoe UI',sans-serif" font-size="22" font-weight="600" fill="#ffffff" opacity="0.85">${esc(c.name)}</text>
<text x="400" y="255" text-anchor="middle" font-family="${EMOJI_FONT}" font-size="150">${emoji}</text>
${titleText}
</svg>`;
}

function itemSvg(
  chain: ChainId,
  emoji: string,
  name: string,
  secret = false
): string {
  const c = CHAINS[chain];
  const lines = wrap(name, 22);
  const nameY = 505 - ((lines.length - 1) * 34) / 2;
  const nameText = lines
    .map(
      (l, i) =>
        `<text x="300" y="${nameY + i * 34}" text-anchor="middle" font-family="Arial,'Segoe UI',sans-serif" font-size="28" font-weight="700" fill="#33241a">${esc(l)}</text>`
    )
    .join("");
  const ring = secret
    ? `<circle cx="300" cy="255" r="175" fill="none" stroke="${c.color}" stroke-width="4" stroke-dasharray="14 10" opacity="0.6"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
<rect width="600" height="600" fill="#fffaf3"/>
<circle cx="300" cy="255" r="170" fill="${c.color}" opacity="0.12"/>
${ring}
<text x="300" y="320" text-anchor="middle" font-family="${EMOJI_FONT}" font-size="170">${emoji}</text>
${nameText}
<circle cx="300" cy="565" r="6" fill="${c.color}"/>
</svg>`;
}

interface SeedItem {
  name: string;
  emoji: string;
  description: string;
  isSecret?: boolean;
}

interface SeedCollection {
  slug: string;
  title: string;
  chain: ChainId;
  emoji: string;
  description: string;
  startDate: string;
  endDate?: string;
  status: "active" | "ended" | "upcoming";
  sourceUrl: string;
  items: SeedItem[];
}

const COLLECTIONS: SeedCollection[] = [
  {
    slug: "vkusno-prostokvashino",
    title: "Простоквашино × Союзмультфильм",
    chain: "vkusno",
    emoji: "🐱",
    description:
      "Коллекция из шести фигурок героев «Простоквашино» в детских наборах Кидз Комбо, запущена 11 марта 2025 года совместно со студией «Союзмультфильм». Каждая игрушка идёт в паре с крутящимся волчком, а на упаковке Кидз Комбо размещён QR-код с онлайн-игрой по мотивам мультфильма.",
    startDate: "2025-03-11",
    status: "ended",
    sourceUrl: "https://vkusnoitochka.ru/articles/news/prostokvashino",
    items: [
      { name: "Кот Матроскин", emoji: "🐱", description: "Хозяйственный кот из деревни Простоквашино. Фигурка в паре с крутящимся волчком." },
      { name: "Дядя Фёдор", emoji: "👦", description: "Мальчик, который уехал жить в Простоквашино. Фигурка в паре с крутящимся волчком." },
      { name: "Шарик", emoji: "🐶", description: "Пёс-фотоохотник из Простоквашино. Фигурка в паре с крутящимся волчком." },
      { name: "Вера Павловна", emoji: "👧", description: "Героиня новых серий «Простоквашино». Фигурка в паре с крутящимся волчком." },
      { name: "Тама-Тама", emoji: "🐭", description: "Герой новых серий «Простоквашино». Фигурка в паре с крутящимся волчком." },
      { name: "Галчонок", emoji: "🐦", description: "Галчонок из Простоквашино. Фигурка в паре с крутящимся волчком." },
    ],
  },
  {
    slug: "vkusno-tri-kota",
    title: "Три кота. Зимние каникулы",
    chain: "vkusno",
    emoji: "⛄",
    description:
      "Зимняя коллекция из пяти интерактивных фигурок по мультсериалу «Три кота», приуроченная к премьере фильма «Три кота. Зимние каникулы» (12 декабря 2024). Игрушки доступны в Кидз Комбо и по отдельности; на упаковке набора — QR-код с онлайн-играми.",
    startDate: "2024-12-10",
    status: "ended",
    sourceUrl: "https://vkusnoitochka.ru/articles/news/kidz-kombo-tri-kota",
    items: [
      { name: "Коржик", emoji: "⛄", description: "Делает снежного ангела." },
      { name: "Карамелька", emoji: "🎁", description: "Выскакивает из подарочной коробки." },
      { name: "Компот", emoji: "🛟", description: "Вылетает из надувной ватрушки." },
      { name: "Рыка", emoji: "🦖", description: "Динозаврик: прячется в ледяном кубе и показывает мордочку при нажатии на крышку." },
      { name: "Леденец", emoji: "🔔", description: "Котёнок: машет лапкой и звонит в колокольчик." },
    ],
  },
  {
    slug: "rostics-soyuzmultfilm",
    title: "Союзмультфильм. 90 лет",
    chain: "rostics",
    emoji: "🎬",
    description:
      "Комбо к 90-летию студии «Союзмультфильм», стартовало 14 июля 2026 года. В коллекции 12 фигурок: классические герои и персонажи новых мультсериалов. Каждая игрушка упакована в индивидуальный мини-баскет. В комбо входят игрушка, маленький картофель фри, напиток и на выбор три наггетса, Чикенбургер или Ай-ролл. С каждого проданного комбо 1 рубль перечисляется в благотворительный фонд «Открывая горизонты».",
    startDate: "2026-07-14",
    status: "active",
    sourceUrl:
      "https://rostics.ru/news/rostics-zapuskaet-kombo-s-kultovymi-personazhamy-souzmulfilma",
    items: [
      { name: "Малыш", emoji: "👦", description: "Герой мультфильма «Малыш и Карлсон». Фигурка в индивидуальном мини-баскете." },
      { name: "Карлсон", emoji: "🚁", description: "Лучший в мире мужчина в самом расцвете сил, живёт на крыше. Фигурка в мини-баскете." },
      { name: "Волк («Ну, погоди!»)", emoji: "🐺", description: "Волк из классического «Ну, погоди!». Фигурка в индивидуальном мини-баскете." },
      { name: "Заяц", emoji: "🐰", description: "Заяц из «Ну, погоди!». Фигурка в индивидуальном мини-баскете." },
      { name: "Шарик", emoji: "🐶", description: "Пёс из «Простоквашино». Фигурка в индивидуальном мини-баскете." },
      { name: "Матроскин", emoji: "🐱", description: "Кот из «Простоквашино». Фигурка в индивидуальном мини-баскете." },
      { name: "Умка", emoji: "🐻‍❄️", description: "Белый медвежонок из мультфильма «Умка». Фигурка в мини-баскете." },
      { name: "Тайке", emoji: "🐻‍❄️", description: "Мама-медведица из «Умки». Фигурка в индивидуальном мини-баскете." },
      { name: "Зо", emoji: "🐮", description: "Герой мультсериала «Оранжевая корова». Фигурка в мини-баскете." },
      { name: "Муся", emoji: "🐹", description: "Герой мультсериала «Оранжевая корова». Фигурка в мини-баскете." },
      { name: "Петя", emoji: "🧒", description: "Герой мультсериала «Приключения Пети и Волка». Фигурка в мини-баскете." },
      { name: "Волк (Петя и Волк)", emoji: "🐺", description: "Волк из «Приключений Пети и Волка». Фигурка в мини-баскете." },
    ],
  },
  {
    slug: "rostics-smeshariki",
    title: "Смешарики",
    chain: "rostics",
    emoji: "🔴",
    description:
      "Комбо со «Смешариками» стартовало 2 декабря 2025 года. В коллекции 7 оригинальных игрушек-конструкторов: фигурка состоит из шарика-мордочки героя и надеваемого скина, детали взаимозаменяемы — можно собирать собственные комбинации персонажей. На вкладышах — идеи игр с фигурками. Доступно во всех ресторанах ROSTIC'S в России, кроме Якутска.",
    startDate: "2025-12-02",
    status: "ended",
    sourceUrl:
      "https://aakr.ru/vstrechaem-zimu-so-smesharikami-v-rostic-s-set-zapuskaet-novoe-kombo-s-personazhami-odnoimennogo-multseriala/",
    items: [
      { name: "Крош", emoji: "🐰", description: "Весёлый кролик-оптимист. Фигурка-конструктор: шарик-мордочка и сменный скин." },
      { name: "Ёжик", emoji: "🦔", description: "Серьёзный ёжик, лучший друг Кроша. Фигурка-конструктор со сменным скином." },
      { name: "Нюша", emoji: "🐷", description: "Романтичная свинка. Фигурка-конструктор со сменным скином." },
      { name: "Бараш", emoji: "🐑", description: "Бараш-поэт. Фигурка-конструктор со сменным скином." },
      { name: "Совунья", emoji: "🦉", description: "Сова-доктор. Фигурка-конструктор со сменным скином." },
      { name: "Лосяш", emoji: "🫎", description: "Лось-учёный. Фигурка-конструктор со сменным скином." },
      { name: "Пин", emoji: "🐧", description: "Пингвин-изобретатель. Фигурка-конструктор со сменным скином." },
    ],
  },
  {
    slug: "rostics-geroychiki",
    title: "Геройчики",
    chain: "rostics",
    emoji: "🦸",
    description:
      "Коллекция по мультсериалу «Геройчики» проходила с 3 июня по 2 сентября 2025 года. В коллекцию вошли 8 героев: Флай, Пинки, Бублик, О-Раш, Генерал Де Кролль, Ко-ко, Глория и Кошка-Точилка. Игрушки выдавались в комбо и были доступны для заказа отдельно.",
    startDate: "2025-06-03",
    endDate: "2025-09-02",
    status: "ended",
    sourceUrl: "https://www.toybytoy.com/toy/Rostics-Heroes",
    items: [
      { name: "Флай", emoji: "🦸", description: "Герой мультсериала «Геройчики»." },
      { name: "Пинки", emoji: "🎀", description: "Герой мультсериала «Геройчики»." },
      { name: "Бублик", emoji: "🍩", description: "Герой мультсериала «Геройчики»." },
      { name: "О-Раш", emoji: "🤖", description: "Герой мультсериала «Геройчики»." },
      { name: "Генерал Де Кролль", emoji: "🎖️", description: "Герой мультсериала «Геройчики»." },
      { name: "Ко-ко", emoji: "🐔", description: "Герой мультсериала «Геройчики»." },
      { name: "Глория", emoji: "⭐", description: "Герой мультсериала «Геройчики»." },
      { name: "Кошка-Точилка", emoji: "🐱", description: "Герой мультсериала «Геройчики»." },
    ],
  },
  {
    slug: "bk-tri-kota",
    title: "Три кота Бокс",
    chain: "burgerking",
    emoji: "🐱",
    description:
      "Коллекция мягких игрушек по мультсериалу «Три кота» в «Три Кота Боксе»: чизбургер, маленький картофель фри, сок и мягкая игрушка. Всего в коллекции 8 игрушек, одна из них — секретная. Список персонажей приведён по отзывам покупателей; акция стартовала в марте 2026 года.",
    startDate: "2026-03-18",
    status: "active",
    sourceUrl:
      "https://irecommend.ru/content/tri-kota-teper-v-burger-king-kakoi-geroi-znamenitogo-multseriala-mne-popalsya",
    items: [
      { name: "Коржик", emoji: "🐱", description: "Мягкая игрушка: озорной котёнок Коржик." },
      { name: "Карамелька", emoji: "🎀", description: "Мягкая игрушка: рассудительная кошечка Карамелька." },
      { name: "Компот", emoji: "🧶", description: "Мягкая игрушка: любознательный котёнок Компот." },
      { name: "Горчица", emoji: "🐱", description: "Мягкая игрушка героя мультсериала «Три кота»." },
      { name: "Лапочка", emoji: "🐱", description: "Мягкая игрушка героя мультсериала «Три кота»." },
      { name: "Сажик", emoji: "🐱", description: "Мягкая игрушка героя мультсериала «Три кота»." },
      { name: "Гоня", emoji: "🐱", description: "Мягкая игрушка героя мультсериала «Три кота»." },
      { name: "Секретная игрушка", emoji: "🎁", description: "Секретная игрушка коллекции: попадается редко, персонаж не раскрывается.", isSecret: true },
    ],
  },
  {
    slug: "dodo-gachiakuta",
    title: "Гачиакута",
    chain: "dodo",
    emoji: "🗑️",
    description:
      "Коллаборация с японским аниме «Гачиакута», стартовала 10 ноября 2026 года во всех пиццериях России. В лимитированное меню вошли пицца «Дзинки» (ветчина, пепперони, моцарелла, тёмный копчёный сырный соус) и «Лимонад Дарителя» (клубника, лимон, лайм). При покупке пиццы «Дзинки» выдаётся брелок-лента с патчами одного из четырёх героев: патчи можно переставлять между лентами и крепить на одежду.",
    startDate: "2026-11-10",
    status: "active",
    sourceUrl: "https://t-j.ru/news/dodo-gachiakuta-2026/",
    items: [
      { name: "Рудо", emoji: "🧢", description: "Брелок-лента с патчами Рудо. Патчи переставляются и крепятся на одежду. Выдаётся при покупке пиццы «Дзинки»." },
      { name: "Энджин", emoji: "🧹", description: "Брелок-лента с патчами Энджина. Выдаётся при покупке пиццы «Дзинки»." },
      { name: "Занка", emoji: "⚔️", description: "Брелок-лента с патчами Занки. Выдаётся при покупке пиццы «Дзинки»." },
      { name: "Рио", emoji: "🎭", description: "Брелок-лента с патчами Рио. Выдаётся при покупке пиццы «Дзинки»." },
    ],
  },
  {
    slug: "dodo-winx",
    title: "Винкс",
    chain: "dodo",
    emoji: "🧚",
    description:
      "Дроп коллаборации с «Винкс» вышел 30 июня 2026 года. В меню: сырная пицца с моцареллой, соусом альфедо и разноцветными сырными шариками в розовой «бимбо-коробке» (799 ₽) и молочный коктейль «малина–каламанси–драгонфрут» в стаканчике с крыльями. Мерч выдавался случайным образом в блинд-боксах: лимитированные карточки с феями и обвес на сумку в виде крыльев. Коллекция быстро раскупалась и перепродавалась перекупщиками.",
    startDate: "2026-06-30",
    status: "ended",
    sourceUrl: "https://srsly.ru/article/show/41608/",
    items: [
      { name: "Карточка: Блум", emoji: "🔥", description: "Лимитированная карточка с феей огня Блум. Выдавалась случайным образом в блинд-боксе." },
      { name: "Карточка: Стелла", emoji: "☀️", description: "Лимитированная карточка с феей солнца Стеллой. Блинд-бокс." },
      { name: "Карточка: Флора", emoji: "🌸", description: "Лимитированная карточка с феей природы Флорой. Блинд-бокс." },
      { name: "Карточка: Муза", emoji: "🎵", description: "Лимитированная карточка с феей музыки Музой. Блинд-бокс." },
      { name: "Карточка: Текна", emoji: "💻", description: "Лимитированная карточка с феей технологий Текной. Блинд-бокс." },
      { name: "Карточка: Лейла", emoji: "💧", description: "Лимитированная карточка с феей вод Лейлой. Блинд-бокс." },
      { name: "Крылья феи (обвес)", emoji: "🪽", description: "Обвес на сумку в виде крыльев феи из коллаборации с Винкс." },
    ],
  },
  {
    slug: "dodo-fixiki",
    title: "Фиксики",
    chain: "dodo",
    emoji: "🔧",
    description:
      "Архивная коллекция 2021 года: при заказе Фикси-пиццы в корзине автоматически появлялась одна из семи игрушек — Нолик, Симка, Папус, Мася, Файер, Шпуля или Верта.",
    startDate: "2021-12-07",
    status: "ended",
    sourceUrl:
      "https://www.toybytoy.com/figures/Dodo-Pizza-has-released-a-set-of-toys-Fixiki",
    items: [
      { name: "Нолик", emoji: "🔵", description: "Младший брат Симки. Игрушка выдавалась при заказе Фикси-пиццы." },
      { name: "Симка", emoji: "🟠", description: "Старшая сестра Нолика. Игрушка выдавалась при заказе Фикси-пиццы." },
      { name: "Папус", emoji: "🔧", description: "Папа фиксиков. Игрушка выдавалась при заказе Фикси-пиццы." },
      { name: "Мася", emoji: "🎀", description: "Мама фиксиков. Игрушка выдавалась при заказе Фикси-пиццы." },
      { name: "Файер", emoji: "🔥", description: "Герой мультсериала «Фиксики». Игрушка выдавалась при заказе Фикси-пиццы." },
      { name: "Шпуля", emoji: "🧵", description: "Герой мультсериала «Фиксики». Игрушка выдавалась при заказе Фикси-пиццы." },
      { name: "Верта", emoji: "🌀", description: "Герой мультсериала «Фиксики». Игрушка выдавалась при заказе Фикси-пиццы." },
    ],
  },
];

async function main() {
  fs.mkdirSync(IMG_DIR, { recursive: true });

  for (const col of COLLECTIONS) {
    const coverPath = `/img/seed/cover-${col.slug}.svg`;
    fs.writeFileSync(
      path.join(IMG_DIR, `cover-${col.slug}.svg`),
      coverSvg(col.chain, col.emoji, col.title),
      "utf8"
    );

    const items = col.items.map((item, i) => {
      const fileName = `item-${col.slug}-${i + 1}.svg`;
      fs.writeFileSync(
        path.join(IMG_DIR, fileName),
        itemSvg(col.chain, item.emoji, item.name, item.isSecret),
        "utf8"
      );
      return {
        name: item.name,
        description: item.description,
        image: `/img/seed/${fileName}`,
        position: i,
        isSecret: item.isSecret ?? false,
      };
    });

    const data = {
      title: col.title,
      chain: col.chain,
      description: col.description,
      coverImage: coverPath,
      startDate: new Date(col.startDate),
      endDate: col.endDate ? new Date(col.endDate) : null,
      status: col.status,
      sourceUrl: col.sourceUrl,
    };

    await prisma.collection.upsert({
      where: { slug: col.slug },
      create: { slug: col.slug, ...data, items: { create: items } },
      update: { ...data, items: { deleteMany: {}, create: items } },
    });
    console.log(`✓ ${col.title} (${items.length} предметов)`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());