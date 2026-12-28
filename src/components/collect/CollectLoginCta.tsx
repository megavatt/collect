"use client";

import Link from "next/link";
import { useCollectionMarks } from "@/components/collect/MarksProvider";

export default function CollectLoginCta() {
  const { loggedIn, status, marks } = useCollectionMarks();
  if (loggedIn) return null;

  const hasData = status !== null || Object.keys(marks).length > 0;

  return (
    <div className="card collect-cta mt-4">
      <div className="card-body d-flex flex-wrap align-items-center gap-3 py-3">
        <div className="flex-grow-1">
          {hasData ? (
            <>
              <b>Отметки хранятся только в этом браузере.</b> Войдите через VK
              или Telegram, чтобы сохранить их в профиле и подобрать обмены.
            </>
          ) : (
            <>
              <b>Собираете эту коллекцию?</b> Войдите через VK или Telegram —
              отметки сохранятся в профиле, и станет видно, кто готов
              поменяться.
            </>
          )}
        </div>
        <Link href="/login" className="btn btn-accent">
          Войти
        </Link>
      </div>
    </div>
  );
}
