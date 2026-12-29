import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Loader2,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { api } from "../api";
import { EncryptedExportModal } from "../components/EncryptedBackupModals";
import { useI18n } from "../i18n";
import type { ExecutionLogRecord } from "../types";

export const AuditPage: React.FC = () => {
  const { t, locale } = useI18n();
  const [logs, setLogs] = useState<ExecutionLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{
    type: "success" | "warning";
    text: string;
  } | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const loadLogs = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.listExecutionLogs(100);
      setLogs(data);
    } catch (err) {
      setLoadError(t("audit.loadFailed", { error: String(err) }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t("audit.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t("audit.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-blue-600" />
            {t("audit.btnExport")}
          </button>
          <button
            type="button"
            onClick={loadLogs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.refresh")}
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      {exportFeedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs ${
            exportFeedback.type === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{exportFeedback.text}</span>
          <button
            type="button"
            onClick={() => setExportFeedback(null)}
            className="shrink-0 underline opacity-75 hover:opacity-100"
          >
            {t("common.close")}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-800">
            {t("audit.emptyTitle")}
          </h3>
          <p className="mt-1 text-sm text-slate-500">{t("audit.emptyDesc")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <div
              key={log.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {log.server_label ?? t("audit.removedServer")}
                  </span>
                  {log.anon_id && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
                      {log.anon_id}
                    </span>
                  )}
                  {log.blocked_by_guard ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {t("audit.badgeBlocked")}
                    </span>
                  ) : log.exit_code === 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t("audit.badgeSuccess")}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                      <XCircle className="h-3.5 w-3.5" />
                      {t("audit.badgeExitCode", { code: log.exit_code ?? "-" })}
                    </span>
                  )}
                  {log.force_unlocked && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {t("audit.badgeForceUnlocked")}
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(log.executed_at).toLocaleString(locale)}
                </span>
              </div>

              <pre className="mt-2.5 overflow-x-auto rounded-xl bg-slate-900 px-3.5 py-2 font-mono text-xs text-slate-100">
                {log.command_text}
              </pre>

              {log.output_excerpt && (
                <pre className="mt-2 max-h-36 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-mono text-[11px] text-slate-700">
                  {log.output_excerpt}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}

      <EncryptedExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExported={(res) => {
          const allMissing = [
            ...res.missing_key_labels,
            ...(res.missing_password_labels ?? []),
          ];
          const hasMissing = allMissing.length > 0;
          const credParts: string[] = [];
          if (res.bundled_keys > 0) {
            credParts.push(
              t("overview.toast.exportBundledKeys", {
                count: res.bundled_keys,
              })
            );
          }
          if ((res.bundled_passwords ?? 0) > 0) {
            credParts.push(
              t("overview.toast.exportBundledPasswords", {
                count: res.bundled_passwords ?? 0,
              })
            );
          }
          const keySummary =
            credParts.length > 0
              ? credParts.join(" / ")
              : t("overview.toast.exportNoKeys");
          setExportFeedback({
            type: hasMissing ? "warning" : "success",
            text: hasMissing
              ? t("audit.exportMissing", {
                  path: res.saved_path,
                  total: res.total_servers,
                  keySummary,
                  labels: allMissing.join(", "),
                })
              : t("audit.exportSuccess", {
                  path: res.saved_path,
                  total: res.total_servers,
                  keySummary,
                }),
          });
        }}
      />
    </div>
  );
};
