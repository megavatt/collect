"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { readLocalMarks, writeLocalMarks } from "@/lib/marks";

// После входа один раз переносит локальные отметки в профиль
// (профильные важнее, локальные только заполняют пустые места) и очищает localStorage
export default function MarksSync({ loggedIn }: { loggedIn: boolean }) {
  const router = useRouter();
  const started = useRef(false);

  useEffect(() => {
    if (!loggedIn || started.current) return;
    const local = readLocalMarks();
    if (Object.keys(local).length === 0) return;
    started.current = true;
    (async () => {
      try {
        const res = await fetch("/api/me/marks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ collections: local }),
        });
        if (res.ok) {
          writeLocalMarks({});
          router.refresh();
        } else {
          started.current = false;
        }
      } catch {
        started.current = false;
      }
    })();
  }, [loggedIn, router]);

  return null;
}
