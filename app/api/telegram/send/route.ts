import { NextResponse } from "next/server";
import { appUrl, telegramEnabled, tg, verifyChat } from "@/lib/telegram-server";

interface Body {
  chatId: number;
  sig: string;
  text: string;
  path?: string;
  button?: string;
}

/**
 * Отправка уведомления донору. В демо список доноров живёт в браузере, поэтому
 * отправку инициирует клиент, а сервер проверяет HMAC-подпись chat_id.
 * В боевой версии отправку делает сервер из очереди notifications (Supabase).
 */
export async function POST(req: Request) {
  if (!telegramEnabled()) return NextResponse.json({ ok: false, error: "disabled" }, { status: 503 });
  const b = (await req.json()) as Body;
  if (!Number.isSafeInteger(b.chatId) || !verifyChat(b.chatId, b.sig)) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }
  const text = String(b.text ?? "").slice(0, 1000);
  const path = typeof b.path === "string" && b.path.startsWith("/") ? b.path : "/donor";
  try {
    await tg("sendMessage", {
      chat_id: b.chatId,
      text,
      reply_markup: { inline_keyboard: [[{ text: (b.button ?? "Открыть Donor.kg").slice(0, 40), url: `${appUrl(req)}${path}` }]] },
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 502 });
  }
}
