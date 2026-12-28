import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { api } from "../api";
import type { GuardEvaluation } from "../types";
import { en } from "./locales/en";
import { ja } from "./locales/ja";
import { zhCN, type TranslationKey } from "./locales/zh-CN";
import { zhTW } from "./locales/zh-TW";

export type Locale = "zh-CN" | "en" | "zh-TW" | "ja";

export type { TranslationKey };

export const LOCALE_OPTIONS: Array<{
  code: Locale;
  label: string;
  shortLabel: string;
}> = [
  { code: "zh-CN", label: "简体中文", shortLabel: "简体" },
  { code: "en", label: "English", shortLabel: "EN" },
  { code: "zh-TW", label: "繁體中文", shortLabel: "繁體" },
  { code: "ja", label: "日本語", shortLabel: "日本語" },
];

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = {
  "zh-CN": zhCN,
  en,
  "zh-TW": zhTW,
  ja,
};

export function normalizeLocale(raw?: string | null): Locale {
  if (!raw) return "zh-CN";
  const lower = raw.trim().toLowerCase().replace(/_/g, "-");
  if (lower.startsWith("en")) return "en";
  if (lower.startsWith("ja")) return "ja";
  if (
    lower.startsWith("zh-tw") ||
    lower.startsWith("zh-hk") ||
    lower.startsWith("zh-mo") ||
    lower.startsWith("zh-hant")
  ) {
    return "zh-TW";
  }
  return "zh-CN";
}

export function detectBrowserLocale(): Locale {
  if (typeof navigator === "undefined") return "zh-CN";
  const candidate = navigator.languages?.[0] ?? navigator.language ?? "zh-CN";
  return normalizeLocale(candidate);
}

export type TranslateFn = (
  key: TranslationKey,
  vars?: Record<string, string | number>
) => string;

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: TranslateFn;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [locale, setLocaleState] = useState<Locale>(() =>
    detectBrowserLocale()
  );

  useEffect(() => {
    let cancelled = false;
    api
      .getAppLanguage()
      .then((saved) => {
        if (!cancelled && saved) {
          setLocaleState(normalizeLocale(saved));
        }
      })
      .catch(() => {
        // Ignore outside Tauri runtime (e.g. plain Vite preview)
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const t = useCallback<TranslateFn>(
    (key, vars) => {
      const dict = DICTIONARIES[locale] ?? zhCN;
      let text: string = dict[key] ?? zhCN[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replaceAll(`{${k}}`, String(v));
        }
      }
      return text;
    },
    [locale]
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
      document.title = t("app.title");
    }
  }, [locale, t]);

  const setLocale = useCallback((next: Locale) => {
    const normalized = normalizeLocale(next);
    setLocaleState(normalized);
    api.setAppLanguage(normalized).catch(() => {
      // Ignore outside Tauri runtime
    });
  }, []);

  const value = useMemo(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return ctx;
}

/**
 * Translate safety-guard warnings using stable backend `rule_codes` when available,
 * falling back to raw backend `reasons` for forward compatibility.
 */
export function translateGuardReasons(
  guard: GuardEvaluation | null | undefined,
  t: TranslateFn
): string[] {
  if (!guard) return [];
  if (guard.rule_codes && guard.rule_codes.length > 0) {
    return guard.rule_codes.map((code, idx) => {
      const key = `guard.${code}` as TranslationKey;
      if (key in zhCN) {
        return t(key);
      }
      return guard.reasons[idx] ?? code;
    });
  }
  return guard.reasons;
}

export function translatePanelName(panelId: string, t: TranslateFn): string {
  const key = `panel.${panelId}` as TranslationKey;
  if (key in zhCN) {
    return t(key);
  }
  return panelId;
}

export function translateWarning(warningCode: string, t: TranslateFn): string {
  const key = `warning.${warningCode}` as TranslationKey;
  if (key in zhCN) {
    return t(key);
  }
  return warningCode;
}

export function translateRiskFlag(flagCode: string, t: TranslateFn): string {
  const key = `flag.${flagCode}` as TranslationKey;
  if (key in zhCN) {
    return t(key);
  }
  return flagCode;
}
