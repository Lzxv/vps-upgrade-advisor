import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import { api } from "../api";
import { useI18n } from "../i18n";
import type { ExportBackupResult, ImportResult } from "../types";

const FALLBACK_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateBrowserFallbackKey(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => FALLBACK_ALPHABET[b & 0x1f]).join("");
  return `VPS-${chars.slice(0, 5)}-${chars.slice(5, 10)}-${chars.slice(
    10,
    15
  )}-${chars.slice(15, 20)}`;
}

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  onExported: (result: ExportBackupResult) => void;
}

export const EncryptedExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  onExported,
}) => {
  const { t } = useI18n();
  const [secretKey, setSecretKey] = useState("");
  const [showKey, setShowKey] = useState(true);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFreshKey = async () => {
    setGenerating(true);
    setError(null);
    setCopied(false);
    try {
      const key = await api.generateBackupKey();
      setSecretKey(key);
    } catch {
      setSecretKey(generateBrowserFallbackKey());
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    if (open) {
      setShowKey(true);
      setExporting(false);
      loadFreshKey();
    }
  }, [open]);

  if (!open) return null;

  const trimmed = secretKey.trim();

  const handleCopy = async () => {
    if (!trimmed) return;
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError(t("backup.export.copyFailed"));
    }
  };

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (trimmed.length < 6) {
      setError(t("backup.export.errTooShort"));
      return;
    }
    setExporting(true);
    try {
      const result = await api.exportEncryptedBackup(trimmed);
      if (result) {
        onExported(result);
        onClose();
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4">
      <form
        onSubmit={handleExport}
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-blue-100 p-2.5 text-blue-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t("backup.export.title")}
              </h2>
              <p className="text-xs text-slate-500">
                {t("backup.export.subtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                {t("backup.export.keyLabel")}
              </label>
              <button
                type="button"
                disabled={generating || exporting}
                onClick={loadFreshKey}
                className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${generating ? "animate-spin" : ""}`}
                />
                {t("backup.export.regenerate")}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type={showKey ? "text" : "password"}
                  value={secretKey}
                  onChange={(e) => {
                    setSecretKey(e.target.value);
                    setCopied(false);
                  }}
                  placeholder={t("backup.export.keyPlaceholder")}
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-3.5 pr-9 font-mono text-sm tracking-wide text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  title={
                    showKey
                      ? t("backup.export.hideKey")
                      : t("backup.export.showKey")
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <button
                type="button"
                disabled={!trimmed}
                onClick={handleCopy}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition ${
                  copied
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    {t("common.copied")}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t("backup.export.copyKey")}
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
            <div className="flex items-center gap-1.5 font-semibold text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {t("backup.export.warnTitle")}
            </div>
            <p className="mt-1 text-amber-800/90">
              {t("backup.export.warnDesc")}
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={exporting}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            disabled={exporting || trimmed.length < 6}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {exporting
              ? t("backup.export.submitting")
              : t("backup.export.submit")}
          </button>
        </div>
      </form>
    </div>
  );
};

interface ImportModalProps {
  pendingFile: { filename: string; content: string } | null;
  onClose: () => void;
  onImported: (result: ImportResult) => Promise<void> | void;
}

export const EncryptedImportModal: React.FC<ImportModalProps> = ({
  pendingFile,
  onClose,
  onImported,
}) => {
  const { t } = useI18n();
  const [secretKey, setSecretKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pendingFile) {
      setSecretKey("");
      setShowKey(false);
      setImporting(false);
      setError(null);
    }
  }, [pendingFile]);

  if (!pendingFile) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = secretKey.trim();
    if (!trimmed) {
      setError(t("backup.import.errEmpty"));
      return;
    }
    setImporting(true);
    setError(null);
    try {
      const res = await api.importEncryptedBackup(pendingFile.content, trimmed);
      await onImported(res);
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="shrink-0 rounded-xl bg-emerald-100 p-2.5 text-emerald-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-slate-900">
                {t("backup.import.title")}
              </h2>
              <p
                title={pendingFile.filename}
                className="mt-0.5 truncate text-xs text-slate-500"
              >
                {t("backup.import.selected", { filename: pendingFile.filename })}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {t("backup.import.keyLabel")}
            </label>
            <div className="relative">
              <input
                type={showKey ? "text" : "password"}
                autoFocus
                value={secretKey}
                onChange={(e) => setSecretKey(e.target.value)}
                placeholder={t("backup.import.keyPlaceholder")}
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-3.5 pr-9 font-mono text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                title={showKey ? t("common.hide") : t("common.show")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-500">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{t("backup.import.note")}</span>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={importing}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            disabled={importing || !secretKey.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {importing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {importing
              ? t("backup.import.submitting")
              : t("backup.import.submit")}
          </button>
        </div>
      </form>
    </div>
  );
};
