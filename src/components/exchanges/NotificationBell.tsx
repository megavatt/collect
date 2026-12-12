"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { timeAgo } from "@/lib/format";

interface NotificationItem {
  id: string;
  kind: string;
  text: string;
  link: string;
  read: boolean;
  createdAt: string;
}

function kindIcon(kind: string): string {
  if (kind === "exchange_accepted") return "bi-check-circle text-success";
  if (kind === "exchange_declined") return "bi-x-circle text-danger";
  if (kind === "exchange_confirmed") return "bi-check2-circle text-success";
  if (kind === "exchange_completed") return "bi-check2-all text-success";
  if (kind === "review_new") return "bi-chat-square-text";
  if (kind === "collection_request_added") return "bi-plus-circle text-success";
  if (kind === "collection_request_declined") return "bi-x-circle text-danger";
  return "bi-arrow-left-right";
}

export default function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    function load() {
      fetch("/api/notifications")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (cancelled || !data) return;
          setItems(data.items ?? []);
          setUnread(data.unread ?? 0);
        })
        .catch(() => {
          // сеть недоступна — колокольчик просто не обновится
        });
    }
    load();
    const timer = setInterval(load, 60000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  async function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    if (unread > 0) {
      setUnread(0);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      await fetch("/api/notifications/read", { method: "POST" }).catch(
        () => null
      );
    }
  }

  function openItem(item: NotificationItem) {
    setOpen(false);
    router.push(item.link);
  }

  return (
    <div className="notification-bell" ref={ref}>
      <button
        type="button"
        className="bell-btn"
        onClick={toggle}
        aria-label="Уведомления"
        aria-expanded={open}
      >
        <i className={`bi ${unread > 0 ? "bi-bell-fill" : "bi-bell"}`} />
        {unread > 0 && (
          <span className="bell-badge">{unread > 9 ? "9+" : unread}</span>
        )}
      </button>
      {open && (
        <div className="notification-dropdown card admin-card">
          <div className="notification-header">Уведомления</div>
          {items.length === 0 ? (
            <div className="notification-empty text-secondary">
              Пока нет уведомлений
            </div>
          ) : (
            <ul className="list-group list-group-flush">
              {items.map((n) => (
                <li key={n.id} className="list-group-item p-0">
                  <button
                    type="button"
                    className={`notification-item${n.read ? "" : " unread"}`}
                    onClick={() => openItem(n)}
                  >
                    <i className={`bi ${kindIcon(n.kind)} mt-1`} />
                    <span className="notification-text">
                      {n.text}
                      <span className="notification-time">
                        {timeAgo(n.createdAt)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}