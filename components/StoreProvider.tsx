"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { DemoState } from "@/lib/types";
import { createSeed } from "@/lib/seed";
import { tick } from "@/lib/engine";
import { DAY, HOUR, MINUTE } from "@/lib/rules";
import { DICTS, type Lang, type TKey } from "@/lib/i18n";
import { dispatchTelegram } from "@/lib/telegram-client";

const STORAGE_KEY = "donorkg-demo-v1";
const LANG_KEY = "donorkg-lang";

interface Ctx {
  state: DemoState;
  now: number;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: TKey) => string;
  dur: (ms: number) => string;
  /** Применяет мутацию к копии состояния, прогоняет tick и сохраняет. Возвращает результат мутации. */
  mutate: <R>(fn: (draft: DemoState, now: number) => R) => R;
  advance: (ms: number) => void;
  resetTime: () => void;
  resetAll: () => void;
}

const StoreCtx = createContext<Ctx | null>(null);

function load(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as DemoState;
      if (s.version === 1) return s;
    }
  } catch {}
  return createSeed(Date.now());
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState | null>(null);
  const [lang, setLangState] = useState<Lang>("ru");
  const [wall, setWall] = useState(() => Date.now());
  const stateRef = useRef<DemoState | null>(null);

  const commit = useCallback((next: DemoState) => {
    // Уведомления в Telegram отправляет только вкладка, которая сама изменила состояние
    if (stateRef.current) dispatchTelegram(stateRef.current, next);
    stateRef.current = next;
    setState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // переполнение localStorage — убираем превью документов
      next.donors.forEach((d) => d.document && delete d.document.dataUrl);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  }, []);

  useEffect(() => {
    const s = load();
    const now = Date.now() + s.timeOffsetMs;
    tick(s, now);
    commit(s);
    const l = localStorage.getItem(LANG_KEY) as Lang | null;
    if (l && l in DICTS) setLangState(l);
    // синхронизация между вкладками (например, «телефон донора» и «ноутбук заявителя»)
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        const s2 = JSON.parse(e.newValue) as DemoState;
        stateRef.current = s2;
        setState(s2);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [commit]);

  // часы + фоновый движок (волны каждые 15 мин, истечение блокировок)
  useEffect(() => {
    const id = setInterval(() => {
      setWall(Date.now());
      const cur = stateRef.current;
      if (!cur) return;
      const draft = structuredClone(cur);
      tick(draft, Date.now() + draft.timeOffsetMs);
      if (JSON.stringify(draft.requests) !== JSON.stringify(cur.requests) ||
          draft.notifications.length !== cur.notifications.length ||
          JSON.stringify(draft.responses) !== JSON.stringify(cur.responses)) {
        commit(draft);
      }
    }, 2000);
    return () => clearInterval(id);
  }, [commit]);

  const mutate = useCallback(
    <R,>(fn: (draft: DemoState, now: number) => R): R => {
      const draft = structuredClone(stateRef.current!);
      const now = Date.now() + draft.timeOffsetMs;
      tick(draft, now);
      const result = fn(draft, now);
      tick(draft, now);
      commit(draft);
      return result;
    },
    [commit],
  );

  const value = useMemo<Ctx | null>(() => {
    if (!state) return null;
    const dict = DICTS[lang];
    const t = (k: TKey) => dict[k] ?? DICTS.ru[k] ?? k;
    const dur = (ms: number) => {
      if (ms <= 0) return `0 ${t("unit.m")}`;
      const d = Math.floor(ms / DAY);
      const h = Math.floor((ms % DAY) / HOUR);
      const m = Math.floor((ms % HOUR) / MINUTE);
      if (d > 0) return `${d} ${t("unit.d")} ${h} ${t("unit.h")}`;
      if (h > 0) return `${h} ${t("unit.h")} ${m} ${t("unit.m")}`;
      return `${Math.max(m, 1)} ${t("unit.m")}`;
    };
    return {
      state,
      now: wall + state.timeOffsetMs,
      lang,
      setLang: (l) => {
        setLangState(l);
        localStorage.setItem(LANG_KEY, l);
      },
      t,
      dur,
      mutate,
      advance: (ms) => {
        const draft = structuredClone(stateRef.current!);
        draft.timeOffsetMs += ms;
        tick(draft, Date.now() + draft.timeOffsetMs);
        commit(draft);
        setWall(Date.now());
      },
      resetTime: () => {
        const draft = structuredClone(stateRef.current!);
        draft.timeOffsetMs = 0;
        commit(draft);
      },
      resetAll: () => commit(createSeed(Date.now())),
    };
  }, [state, lang, wall, mutate, commit]);

  if (!value) {
    return <div className="p-10 text-center text-neutral-400">Donor.kg…</div>;
  }
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error("useStore outside StoreProvider");
  return ctx;
}
