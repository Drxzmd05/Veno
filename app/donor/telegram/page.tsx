"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { sendTest } from "@/lib/telegram-client";
import { useStore } from "@/components/StoreProvider";
import { Card } from "@/components/ui";

/** Сюда ведёт кнопка «Привязать профиль» из бота: ?d=<donorId>&chat=<chatId>&sig=<hmac> */
export default function TelegramLink() {
  const { state, mutate } = useStore();
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const donorId = q.get("d") ?? "";
    const chatId = Number(q.get("chat"));
    const sig = q.get("sig") ?? "";
    if (!state.donors.some((d) => d.id === donorId)) {
      setError("Профиль донора не найден в этом браузере. Вставьте код привязки из сообщения бота в кабинете донора на том устройстве, где вы регистрировались.");
      return;
    }
    if (!Number.isSafeInteger(chatId) || !/^[0-9a-f]{12}$/.test(sig)) {
      setError("Ссылка повреждена.");
      return;
    }
    mutate((s) => {
      const d = s.donors.find((x) => x.id === donorId)!;
      d.tgChatId = chatId;
      d.tgSig = sig;
      s.session.donorId = donorId;
    });
    sendTest(chatId, sig);
    router.replace("/donor");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <Card className="mx-auto max-w-xl text-sm">{error || "Подключаем Telegram…"}</Card>;
}
