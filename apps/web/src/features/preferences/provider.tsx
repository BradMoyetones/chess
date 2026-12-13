"use client";
// Los ajustes en vivo: el engranaje o Ajustes los cambian y cada tablero de la página se redibuja al momento; el guardado
// va por detrás y, si falla, vuelven los de antes.
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { savePreferences } from "./actions";
import type { Preferences } from "./preferences";

type Value = { readonly prefs: Preferences; readonly change: (changes: Partial<Preferences>) => void; readonly error: boolean };
const Context = createContext<Value | null>(null);

export function PreferencesProvider({ initial, children }: { initial: Preferences; children: ReactNode }) {
  const [prefs, setPrefs] = useState(initial);
  const [error, setError] = useState(false);
  const [, startTransition] = useTransition();

  const change = (changes: Partial<Preferences>) => {
    const before = prefs;
    setPrefs({ ...prefs, ...changes });
    setError(false);
    startTransition(async () => {
      if ((await savePreferences(changes)).ok) return;
      setPrefs(before);
      setError(true);
    });
  };

  return <Context value={{ prefs, change, error }}>{children}</Context>;
}

export function usePreferences(): Value {
  const value = useContext(Context);
  if (!value) throw new Error("usePreferences fuera de PreferencesProvider");
  return value;
}
