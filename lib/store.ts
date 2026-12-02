"use client";

import { useCallback, useEffect, useState } from "react";

const EVT = "simagang:store";

export function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}

export function writeStore<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(EVT, { detail: key }));
  } catch {}
}

/**
 * State yang disimpan di localStorage dan tersinkron antar komponen & antar tab.
 * Simulasi "realtime" sebelum ada backend; ganti dengan API/WebSocket nanti.
 */
export function useStore<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const load = () => setValue(readStore(key, initial));
    load();
    setReady(true);
    const onEvt = (e: Event) => { if ((e as CustomEvent).detail === key) load(); };
    const onStorage = (e: StorageEvent) => { if (e.key === key) load(); };
    window.addEventListener(EVT, onEvt);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener(EVT, onEvt); window.removeEventListener("storage", onStorage); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const set = useCallback((v: T | ((p: T) => T)) => {
    const next = typeof v === "function" ? (v as (p: T) => T)(readStore(key, initial)) : v;
    writeStore(key, next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [value, set, ready];
}