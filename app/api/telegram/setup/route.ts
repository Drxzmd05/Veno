import { NextResponse } from "next/server";
import { appUrl, botUsername, telegramEnabled, tg } from "@/lib/telegram-server";

/** Одноразовая настройка: GET /api/telegram/setup?key=<TELEGRAM_WEBHOOK_SECRET> */
export async function GET(req: Request) {
  if (!telegramEnabled()) return NextResponse.json({ error: "TELEGRAM_BOT_TOKEN / TELEGRAM_WEBHOOK_SECRET не заданы" }, { status: 500 });
  const key = new URL(req.url).searchParams.get("key");
  if (key !== process.env.TELEGRAM_WEBHOOK_SECRET) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const url = `${appUrl(req)}/api/telegram/webhook`;
  await tg("setWebhook", {
    url,
    secret_token: process.env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
  await tg("setMyCommands", { commands: [{ command: "start", description: "Подключить уведомления Donor.kg" }] });
  const info = await tg("getWebhookInfo");
  return NextResponse.json({ ok: true, bot: `@${await botUsername()}`, webhook: info });
}
