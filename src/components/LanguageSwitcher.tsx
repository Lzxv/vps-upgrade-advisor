import React from "react";
import { Globe } from "lucide-react";
import { LOCALE_OPTIONS, useI18n, type Locale } from "../i18n";

interface Props {
  compact?: boolean;
  className?: string;
}

export const LanguageSwitcher: React.FC<Props> = ({
  compact = false,
  className = "",
}) => {
  const { locale, setLocale, t } = useI18n();

  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-blue-300 ${className}`}
      title={t("common.language")}
    >
      <Globe className="h-3.5 w-3.5 shrink-0 text-blue-600" />
      <select
        aria-label={t("common.language")}
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className="w-full cursor-pointer bg-transparent text-xs font-medium text-slate-700 outline-none"
      >
        {LOCALE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {compact ? opt.label : opt.label}
          </option>
        ))}
      </select>
    </label>
  );
};
