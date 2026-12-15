import { NextResponse } from "next/server";
import { appUrl, signChat, telegramEnabled, tg } from "@/lib/telegram-server";

interface Update {
  message?: { chat: { id: number; type: string }; text?: string; from?: { first_name?: string } };
}

export async function POST(req: Request) {
  if (!telegramEnabled()) return NextResponse.json({ ok: false }, { status: 503 });
  if (req.headers.get("x-telegram-bot-api-secret-token") !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const update = (await req.json()) as Update;
  const msg = update.message;
  if (!msg || msg.chat.type !== "private" || !msg.text) return NextResponse.json({ ok: true });

  const base = appUrl(req);
  const [cmd, payload] = msg.text.trim().split(/\s+/, 2);
  try {
    if (cmd === "/start" && payload && /^[\w-]{2,40}$/.test(payload)) {
      const chatId = msg.chat.id;
      const link = `${base}/donor/telegram?d=${encodeURIComponent(payload)}&chat=${chatId}&sig=${signChat(chatId)}`;
      const code = `${chatId}-${signChat(chatId)}`;
      await tg("sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          "🩸 <b>Donor.kg</b>\n\nОсталось одно действие: нажмите кнопку ниже, чтобы привязать этот Telegram к профилю донора.\n\n" +
          `Если кнопка открыла другой браузер, скопируйте код привязки и вставьте его в кабинете донора:\n<code>${code}</code>\n\n` +
          "После этого бот будет присылать запросы, когда рядом понадобится ваша группа крови.",
        reply_markup: { inline_keyboard: [[{ text: "✅ Привязать профиль", url: link }]] },
      });
    } else {
      await tg("sendMessage", {
        chat_id: msg.chat.id,
        text:
          "🩸 Donor.kg — поиск доноров крови в Бишкеке.\n\nЧтобы получать уведомления, зарегистрируйтесь как донор и нажмите «Подключить Telegram» в кабинете.",
        reply_markup: { inline_keyboard: [[{ text: "Открыть Donor.kg", url: `${base}/donor` }]] },
      });
    }
  } catch (e) {
    console.error("telegram webhook", e);
  }
  // Всегда 200, иначе Telegram будет повторять апдейт
  return NextResponse.json({ ok: true });
}
