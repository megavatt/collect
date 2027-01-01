import fs from "fs/promises";
import path from "path";

// Подтверждение уничтожения ПДн (приказ РКН № 179 от 28.10.2022):
// акт об уничтожении (п. 3 Требований) + запись журнала событий (п. 5).
// Каталог pdn-acts/ не в git и не раздаётся сайтом; хранение 3 года (п. 8).
// PDN_ACTS_DIR нужен смоук-тестам, чтобы не писать в боевой каталог.
export function actsDir(): string {
  return process.env.PDN_ACTS_DIR ?? path.join(process.cwd(), "pdn-acts");
}

const OPERATOR =
  "Сарханов Юрий Николаевич (физическое лицо), Свердловская область, г. Екатеринбург, admin@sobirushka.ru";
const SYSTEM = "«Собирушка» (sobirushka.ru), база данных SQLite";
const CATEGORIES =
  "никнейм, город, аватар (файл), идентификатор ВКонтакте, контакт для связи (в зашифрованном виде), способы доставки, отметки предметов, собираемые коллекции, история обменов, отзывы, уведомления, запросы на добавление коллекций";
const METHOD =
  "автоматизированное безвозвратное удаление записей из базы данных (каскадное удаление связанных записей) и удаление файла аватара с диска";

export interface DestructionSubject {
  userId: string;
  nickname: string | null;
  providerId: string;
}

export async function recordDestruction(
  subject: DestructionSubject,
  reason: string
): Promise<void> {
  const dir = actsDir();
  await fs.mkdir(dir, { recursive: true });
  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  const actName = `akt-${stamp}-${subject.userId}.md`;
  const subjectLine = `никнейм ${subject.nickname ? `«${subject.nickname}»` : "(не указан)"}, идентификатор пользователя ${subject.userId}, идентификатор ВКонтакте ${subject.providerId}`;

  const act = `# Акт об уничтожении персональных данных

${actName}

- **Оператор (п. 3а):** ${OPERATOR}
- **Обработка по поручению (п. 3б):** не привлекалась — уничтожение выполнено оператором средствами собственной информационной системы
- **Субъект (п. 3в):** ${subjectLine}
- **Категории уничтоженных данных (п. 3д):** ${CATEGORIES}
- **Информационная система (п. 3ж):** ${SYSTEM}
- **Способ уничтожения (п. 3з):** ${METHOD}
- **Причина уничтожения (п. 3и):** ${reason}
- **Дата уничтожения (п. 3к):** ${now.toISOString()}
- **Уничтожение выполнил (п. 3г):** Сарханов Юрий Николаевич, оператор персональных данных (автоматизированно средствами ИС «Собирушка»)

Акт сформирован автоматически при удалении аккаунта и подлежит подписанию оператором (порядок — legal/internal/poryadok-unichtozheniya.md). Хранится 3 года с момента уничтожения (п. 8 Требований, приказ РКН № 179).

Подпись оператора: ______________ / Сарханов Ю.Н.
`;

  const entry = {
    date: now.toISOString(),
    subject: {
      userId: subject.userId,
      nickname: subject.nickname,
      vkId: subject.providerId,
    },
    categories: CATEGORIES,
    system: SYSTEM,
    reason,
  };

  await fs.writeFile(path.join(dir, actName), act, "utf8");
  await fs.appendFile(
    path.join(dir, "journal.jsonl"),
    JSON.stringify(entry) + "\n",
    "utf8"
  );
}