import type { DemoState } from "./types";
import { WAVE_RADIUS_KM } from "./rules";

const URG: Record<string, string> = { critical: "🚨 КРИТИЧНО, нужна сегодня", urgent: "⚠️ Срочно, 1–2 дня", planned: "Планово" };

function post(chatId: number, sig: string, text: string, path = "/donor", button?: string) {
  fetch("/api/telegram/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chatId, sig, text, path, button }),
  }).catch(() => {});
}

export function parseLinkCode(code: string): { chatId: number; sig: string } | null {
  const m = code.trim().match(/^(\d{1,15})-([0-9a-f]{12})$/);
  return m ? { chatId: Number(m[1]), sig: m[2] } : null;
}

export function sendTest(chatId: number, sig: string) {
  post(chatId, sig, "✅ Donor.kg: уведомления подключены. Мы напишем, когда рядом понадобится ваша группа крови.");
}

/**
 * Сравнивает состояние до и после изменения и отправляет в Telegram то, что появилось нового:
 * уведомления волн и благодарность после подтверждённой сдачи.
 */
export function dispatchTelegram(prev: DemoState, next: DemoState) {
  const seen = new Set(prev.notifications.map((n) => n.id));
  for (const n of next.notifications) {
    if (seen.has(n.id)) continue;
    const d = next.donors.find((x) => x.id === n.donorId);
    const r = next.requests.find((x) => x.id === n.requestId);
    const c = r && next.clinics.find((x) => x.id === r.clinicId);
    if (!d?.tgChatId || !d.tgSig || !r || !c) continue;
    const radius = WAVE_RADIUS_KM[n.wave];
    post(
      d.tgChatId,
      d.tgSig,
      `🩸 Нужна кровь ${r.bloodGroup}, ${r.units} доз.\n` +
        `🏥 ${c.name}\n📍 ${n.distanceKm} км от вашего района\n${URG[r.urgency]}\n\n` +
        `Волна ${n.wave} (${radius === Infinity ? "весь город" : `до ${radius} км`}). ` +
        `Если можете сдать, нажмите кнопку и подтвердите в приложении. Телефон заявителя откроется после отклика.`,
      "/donor",
      "🩸 Я могу сдать",
    );
  }
  const before = new Map(prev.responses.map((x) => [x.id, x.status]));
  for (const resp of next.responses) {
    if (resp.status !== "donated" || before.get(resp.id) === "donated") continue;
    const d = next.donors.find((x) => x.id === resp.donorId);
    if (!d?.tgChatId || !d.tgSig || !d.cooldownUntil) continue;
    post(
      d.tgChatId,
      d.tgSig,
      `💚 Спасибо! Донация подтверждена.\nВы на восстановлении 60 дней и вернётесь в поиск ${new Date(d.cooldownUntil).toLocaleDateString("ru-RU")}.`,
    );
  }
}
