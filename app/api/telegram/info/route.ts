import { NextResponse } from "next/server";
import { botUsername, telegramEnabled } from "@/lib/telegram-server";

export async function GET() {
  if (!telegramEnabled()) return NextResponse.json({ enabled: false });
  try {
    return NextResponse.json({ enabled: true, username: await botUsername() });
  } catch (e) {
    return NextResponse.json({ enabled: false, error: String(e) });
  }
}
