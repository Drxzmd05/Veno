"use client";

import Link from "next/link";
import { useState } from "react";
import { availability, COOLDOWN_MS, maskName } from "@/lib/rules";
import { DISTRICTS } from "@/lib/seed";
import { confirmDonation, decline, respond } from "@/lib/engine";
import { useStore } from "@/components/StoreProvider";
import { TelegramConnect } from "@/components/TelegramConnect";
import { AvailabilityBadge, BloodBadge, Card, Disclaimer, btn } from "@/components/ui";

export default function DonorCabinet() {
  const { t, state, now, mutate, dur, lang } = useStore();
  const [filter, setFilter] = useState("");
  const donor = state.donors.find((d) => d.id === state.session.donorId);
  const locale = lang === "en" ? "en-GB" : "ru-RU";

  if (!donor) {
    const list = state.donors.filter((d) => d.name.toLowerCase().includes(filter.toLowerCase()));
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="text-2xl font-bold">{t("cab.title")}</h1>
        <Link href="/donor/register" className={`${btn.primary} w-full`}>{t("home.beDonor")}</Link>
        <p className="text-center text-sm text-neutral-500">{t("cab.or")}</p>
        <Card>
          <h2 className="mb-2 font-semibold">{t("cab.choose")}</h2>
          <input
            className="mb-3 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
            placeholder="Поиск по имени"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <ul className="max-h-96 divide-y divide-neutral-100 overflow-auto">
            {list.map((d) => (
              <li key={d.id}>
                <button
                  className="flex w-full items-center gap-3 py-2 text-left hover:bg-neutral-50"
                  onClick={() => mutate((s) => void (s.session.donorId = d.id))}
                >
                  <BloodBadge group={d.bloodGroup} size="sm" />
                  <span className="flex-1">{d.name}</span>
                  <span className="text-xs text-neutral-400">{DISTRICTS.find((x) => x.id === d.districtId)?.name.split(" / ")[0]}</span>
                  <AvailabilityBadge a={availability(d, now)} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  const a = availability(donor, now);
  const inbox = state.notifications
    .filter((n) => n.donorId === donor.id)
    .sort((x, y) => y.at - x.at)
    .map((n) => {
      const req = state.requests.find((r) => r.id === n.requestId)!;
      const clinic = state.clinics.find((c) => c.id === req.clinicId)!;
      const resp = state.responses.find((r) => r.requestId === req.id && r.donorId === donor.id) ?? null;
      return { n, req, clinic, resp };
    });
  const cooldownLeft = donor.cooldownUntil ? donor.cooldownUntil - now : 0;
  const cooldownPct = cooldownLeft > 0 ? 100 - (cooldownLeft / COOLDOWN_MS) * 100 : 100;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{t("cab.title")}</h1>
        <button className={btn.ghost} onClick={() => mutate((s) => void (s.session.donorId = null))}>{t("cab.logout")}</button>
      </div>

      <Card>
        <div className="flex items-center gap-4">
          <BloodBadge group={donor.bloodGroup} size="lg" />
          <div className="flex-1">
            <div className="text-lg font-semibold">{donor.name}</div>
            <div className="text-sm text-neutral-500">{DISTRICTS.find((x) => x.id === donor.districtId)?.name}</div>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              donor.status === "verified" ? "bg-emerald-100 text-emerald-800" : donor.status === "pending" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"
            }`}
          >
            {donor.status === "verified" ? "✓ " : ""}
            {t(`status.${donor.status}`)}
          </span>
        </div>
        {donor.status === "pending" && (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">⏳ {t("reg.done")}</p>
        )}
        {donor.status === "rejected" && (
          <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-900">
            {t("cab.rejected")}: {donor.rejectReason}
          </p>
        )}
      </Card>

      {donor.status === "verified" && (
        <Card>
          <div className="flex items-center justify-between">
            <AvailabilityBadge a={a} />
            <div className="flex rounded-xl bg-neutral-100 p-1 text-sm">
              <button
                className={`rounded-lg px-3 py-1.5 ${donor.ready ? "bg-emerald-600 font-semibold text-white" : "text-neutral-600"}`}
                onClick={() => mutate((s) => void (s.donors.find((d) => d.id === donor.id)!.ready = true))}
              >
                {t("cab.ready")}
              </button>
              <button
                className={`rounded-lg px-3 py-1.5 ${!donor.ready ? "bg-neutral-700 font-semibold text-white" : "text-neutral-600"}`}
                onClick={() => mutate((s) => void (s.donors.find((d) => d.id === donor.id)!.ready = false))}
              >
                {t("cab.pause")}
              </button>
            </div>
          </div>

          {cooldownLeft > 0 && (
            <div className="mt-4">
              <div className="flex justify-between text-sm">
                <span>{t("cab.cooldownLeft")}</span>
                <b>{dur(cooldownLeft)}</b>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-amber-100">
                <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${cooldownPct}%` }} />
              </div>
              <div className="mt-1 text-xs text-neutral-500">
                {t("cab.cooldownBack")}: {new Date(donor.cooldownUntil!).toLocaleDateString(locale)}
              </div>
            </div>
          )}
          {donor.softLockUntil && donor.softLockUntil > now && (
            <p className="mt-4 rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
              🔒 {t("cab.softLock")} <b>{dur(donor.softLockUntil - now)}</b>
            </p>
          )}
          {donor.lastDonationAt && (
            <p className="mt-3 text-xs text-neutral-500">
              {t("lastDonation")}: {new Date(donor.lastDonationAt).toLocaleDateString(locale)}
            </p>
          )}
        </Card>
      )}

      {donor.status !== "rejected" && <TelegramConnect donor={donor} />}

      <Card>
        <h2 className="mb-3 font-semibold">📨 {t("cab.incoming")}</h2>
        {inbox.length === 0 && <p className="text-sm text-neutral-500">{t("cab.noIncoming")}</p>}
        <ul className="space-y-3">
          {inbox.map(({ n, req, clinic, resp }) => (
            <li key={n.id} className="rounded-xl border border-neutral-200 p-3">
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <span>🤖 @DonorKgBot</span>
                <span>·</span>
                <span>{new Date(n.at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</span>
                <span className="ml-auto">{t("req.wave")} {n.wave}</span>
              </div>
              <p className="mt-1 text-sm">
                🩸 {req.urgency === "critical" ? "СРОЧНО! " : ""}Нужна кровь <b>{req.bloodGroup}</b> ({req.units} доз) ·{" "}
                <b>{clinic.name}</b> · {n.distanceKm} км от вас
              </p>
              {req.status !== "open" && !resp && <p className="mt-2 text-xs text-neutral-500">{t(`req.status.${req.status}`)}</p>}
              {req.status === "open" && !resp && (
                <div className="mt-3 flex gap-2">
                  <button
                    className={btn.primary}
                    disabled={a !== "available"}
                    onClick={() => {
                      const err = mutate((s, t0) => respond(s, donor.id, req.id, t0));
                      if (err) alert(err);
                    }}
                  >
                    {t("cab.canDonate")}
                  </button>
                  <button className={btn.secondary} onClick={() => mutate((s, t0) => decline(s, donor.id, req.id, t0))}>
                    {t("cab.cannot")}
                  </button>
                </div>
              )}
              {resp?.status === "responded" && (
                <div className="mt-3 space-y-2 rounded-lg bg-sky-50 p-3 text-sm">
                  <div>
                    {t("cab.contact")}: <b>{maskName(req.requesterName)}</b>{" "}
                    <a className="font-semibold text-red-700 underline" href={`tel:${req.phone.replace(/\s/g, "")}`}>{req.phone}</a>
                  </div>
                  <div className="text-xs text-neutral-600">📍 {clinic.name}, {clinic.address}</div>
                  <button className={btn.primary} onClick={() => mutate((s, t0) => confirmDonation(s, resp.id, "donor", t0))}>
                    ✓ {t("cab.donated")}
                  </button>
                </div>
              )}
              {resp?.status === "donated" && <p className="mt-2 text-sm font-semibold text-emerald-700">✓ Спасибо! Донация подтверждена.</p>}
              {resp?.status === "declined" && <p className="mt-2 text-xs text-neutral-500">{t("cab.cannot")}</p>}
              {resp?.status === "expired" && <p className="mt-2 text-xs text-neutral-500">Время отклика истекло (4 ч)</p>}
            </li>
          ))}
        </ul>
      </Card>
      <Disclaimer />
    </div>
  );
}
