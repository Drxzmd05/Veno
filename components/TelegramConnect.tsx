"use client";

import { useEffect, useState } from "react";
import type { Donor } from "@/lib/types";
import { parseLinkCode, sendTest } from "@/lib/telegram-client";
import { useStore } from "./StoreProvider";
import { Card, btn, inputCls } from "./ui";

export function TelegramConnect({ donor }: { donor: Donor }) {
  const { mutate } = useStore();
  const [info, setInfo] = useState<{ enabled: boolean; username?: string } | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/telegram/info").then((r) => r.json()).then(setInfo).catch(() => setInfo({ enabled: false }));
  }, []);

  if (!info) return null;
  if (!info.enabled) {
    return (
      <Card className="text-sm text-neutral-500">🤖 Telegram-бот не настроен: уведомления показываются только во «Входящих» ниже.</Card>
    );
  }

  if (donor.tgChatId) {
    return (
      <Card className="flex flex-wrap items-center gap-3 text-sm">
        <span className="flex-1">✅ Telegram подключён к <b>@{info.username}</b></span>
        <button className={btn.secondary} onClick={() => sendTest(donor.tgChatId!, donor.tgSig!)}>Тестовое сообщение</button>
        <button
          className={btn.ghost}
          onClick={() =>
            mutate((s) => {
              const d = s.donors.find((x) => x.id === donor.id)!;
              delete d.tgChatId;
              delete d.tgSig;
            })
          }
        >
          Отключить
        </button>
      </Card>
    );
  }

  function link() {
    const p = parseLinkCode(code);
    if (!p) return setErr("Неверный код. Скопируйте его целиком из сообщения бота.");
    mutate((s) => {
      const d = s.donors.find((x) => x.id === donor.id)!;
      d.tgChatId = p.chatId;
      d.tgSig = p.sig;
    });
    sendTest(p.chatId, p.sig);
  }

  return (
    <Card className="space-y-3 text-sm">
      <div className="font-semibold">🤖 Уведомления в Telegram</div>
      <a
        href={`https://t.me/${info.username}?start=${donor.id}`}
        target="_blank"
        rel="noreferrer"
        className={`${btn.primary} w-full bg-sky-500 hover:bg-sky-600`}
      >
        Подключить @{info.username}
      </a>
      <p className="text-neutral-500">Нажмите Start в боте. Если кнопка бота открыла другой браузер, вставьте сюда код привязки из сообщения:</p>
      <div className="flex gap-2">
        <input className={inputCls} placeholder="123456789-abcdef123456" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className={btn.secondary} onClick={link}>OK</button>
      </div>
      {err && <p className="text-red-600">{err}</p>}
    </Card>
  );
}
