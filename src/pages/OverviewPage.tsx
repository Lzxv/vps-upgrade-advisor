import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowUpDown,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  HardDrive,
  KeyRound,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api } from "../api";
import { AddServerModal } from "../components/AddServerModal";
import { DecisionDrawer } from "../components/DecisionDrawer";
import {
  EncryptedExportModal,
  EncryptedImportModal,
} from "../components/EncryptedBackupModals";
import { FingerprintDialog } from "../components/FingerprintDialog";
import { SshKeyWizardModal } from "../components/SshKeyWizardModal";
import {
  translatePanelName,
  useI18n,
  type TranslationKey,
} from "../i18n";
import {
  base64ToBytes,
  decodeImportBytes,
  isEncryptedBackupText,
  parseImportText,
} from "../utils/exportFile";
import type {
  AddServerResult,
  ImportResult,
  ImportServerItem,
  InspectionView,
  ServerOverview,
  ServerRecord,
} from "../types";

interface PendingFingerprintState {
  serverId: number;
  serverLabel: string;
  host: string;
  port: number;
  fingerprint: string;
  expectedFingerprint?: string | null;
  isChangedWarning: boolean;
}

const STATUS_BADGE: Record<string, { key: TranslationKey; cls: string }> = {
  online: { key: "status.online", cls: "bg-emerald-100 text-emerald-700" },
  unknown: { key: "status.unknown", cls: "bg-slate-100 text-slate-600" },
  needs_credentials: {
    key: "status.needs_credentials",
    cls: "bg-amber-100 text-amber-800",
  },
  needs_fingerprint: {
    key: "status.needs_fingerprint",
    cls: "bg-amber-100 text-amber-800",
  },
  fingerprint_changed: {
    key: "status.fingerprint_changed",
    cls: "bg-rose-100 text-rose-700",
  },
  auth_failed: {
    key: "status.auth_failed",
    cls: "bg-rose-100 text-rose-700",
  },
  port_unreachable: {
    key: "status.port_unreachable",
    cls: "bg-rose-100 text-rose-700",
  },
};

const DECISION_BADGE: Record<string, { key: TranslationKey; cls: string }> = {
  upgrade_now: {
    key: "decision.upgrade_now",
    cls: "bg-emerald-100 text-emerald-800",
  },
  security_only: {
    key: "decision.security_only",
    cls: "bg-blue-100 text-blue-800",
  },
  snapshot_first: {
    key: "decision.snapshot_first",
    cls: "bg-amber-100 text-amber-800",
  },
  hold: { key: "decision.hold", cls: "bg-rose-100 text-rose-800" },
};

function daysUntilExpiry(expiresAt?: string | null): number | null {
  if (!expiresAt) return null;
  const cleaned = expiresAt.trim().split(/[ T]/)[0];
  const m = cleaned.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  const target = m
    ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    : new Date(`${cleaned}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function computeUrgencyScore(item: ServerOverview): number {
  let score = 0;
  const st = item.server.last_status;
  if (
    st === "fingerprint_changed" ||
    st === "auth_failed" ||
    st === "port_unreachable"
  ) {
    score += 100;
  } else if (st === "needs_credentials") {
    score += 65;
  } else if (st === "needs_fingerprint" || st === "unknown") {
    score += 20;
  }

  const san = item.latest_sanitized;
  if (san?.local_risk_flags.includes("disk_critically_low")) score += 80;
  if (san?.local_risk_flags.includes("memory_critically_low")) score += 50;
  if ((san?.security_updates ?? 0) > 0) score += 40;
  if (san?.security_baseline && san.security_baseline.security_score < 60) {
    score += 35;
  }
  if (item.latest_decision?.decision === "hold") score += 70;
  if (item.latest_decision?.decision === "snapshot_first") score += 30;

  const expDays = daysUntilExpiry(item.server.expires_at);
  if (expDays !== null) {
    if (expDays <= 7) score += 85;
    else if (expDays <= 30) score += 35;
  }

  return score;
}

export const OverviewPage: React.FC = () => {
  const { t } = useI18n();
  const [servers, setServers] = useState<ServerOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingServer, setEditingServer] = useState<ServerRecord | null>(null);
  const [sortByUrgency, setSortByUrgency] = useState(true);
  const [inspectingIds, setInspectingIds] = useState<Record<number, boolean>>(
    {}
  );
  const [batchProgress, setBatchProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [toast, setToast] = useState<{
    type: "info" | "error" | "success";
    text: string;
  } | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [exportMissingKeys, setExportMissingKeys] = useState<string[]>([]);
  const [activeInspection, setActiveInspection] =
    useState<InspectionView | null>(null);
  const [fpDialog, setFpDialog] = useState<PendingFingerprintState | null>(
    null
  );
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [pendingEncryptedImport, setPendingEncryptedImport] = useState<{
    filename: string;
    content: string;
  } | null>(null);
  const [keyWizardState, setKeyWizardState] = useState<{
    server: ServerRecord;
    passwordAuthStatus?: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const batchInspecting = batchProgress !== null;

  const showToast = (type: "info" | "error" | "success", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 6000);
  };

  const loadServers = async () => {
    try {
      const list = await api.listServers();
      setServers(list);
    } catch (err) {
      showToast("error", t("overview.toast.loadFailed", { error: String(err) }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadServers();
  }, []);

  const displayedServers = useMemo(() => {
    if (!sortByUrgency) return servers;
    return [...servers].sort(
      (a, b) => computeUrgencyScore(b) - computeUrgencyScore(a)
    );
  }, [servers, sortByUrgency]);

  const handleServerSaved = (res: AddServerResult, isEdit: boolean) => {
    setModalOpen(false);
    setEditingServer(null);
    loadServers();
    if (res.probe.status === "ok") {
      showToast(
        "success",
        isEdit
          ? t("overview.toast.updatedOnline", { label: res.server.label })
          : t("overview.toast.savedOnline", { label: res.server.label })
      );
    } else if (
      (res.probe.status === "needs_fingerprint" ||
        res.probe.status === "fingerprint_changed") &&
      res.probe.pending_fingerprint
    ) {
      setFpDialog({
        serverId: res.server.id,
        serverLabel: res.server.label,
        host: res.server.host,
        port: res.server.port,
        fingerprint: res.probe.pending_fingerprint,
        expectedFingerprint: res.probe.expected_fingerprint,
        isChangedWarning: res.probe.status === "fingerprint_changed",
      });
    } else {
      showToast(
        "error",
        isEdit
          ? t("overview.toast.updatedProbeError", {
              label: res.server.label,
              message: res.probe.message,
            })
          : t("overview.toast.savedProbeError", {
              label: res.server.label,
              message: res.probe.message,
            })
      );
    }
  };

  const handleConfirmFingerprint = async () => {
    if (!fpDialog) return;
    try {
      const res = await api.confirmFingerprint(
        fpDialog.serverId,
        fpDialog.fingerprint
      );
      setFpDialog(null);
      await loadServers();
      if (res.probe.status === "ok") {
        showToast(
          "success",
          t("overview.toast.fpConfirmed", { label: res.server.label })
        );
      } else {
        showToast("error", res.probe.message);
      }
    } catch (err) {
      showToast("error", t("overview.toast.fpFailed", { error: String(err) }));
    }
  };

  const handleInspectOne = async (
    item: ServerOverview,
    openDrawer = true,
    quietBatch = false
  ): Promise<"ok" | "needs_fingerprint" | "error"> => {
    if (item.server.last_status === "needs_credentials") {
      if (!quietBatch) {
        setEditingServer(item.server);
        setModalOpen(true);
        showToast(
          "info",
          t("overview.toast.fillCredFirst", { label: item.server.label })
        );
      }
      return "error";
    }

    const id = item.server.id;
    setInspectingIds((p) => ({ ...p, [id]: true }));
    try {
      const res = await api.inspectServer(id);
      if (!quietBatch) {
        await loadServers();
      }
      if (res.inspection) {
        if (openDrawer) {
          setActiveInspection(res.inspection);
        }
        if (!quietBatch) {
          showToast(
            "success",
            t("overview.toast.inspectDone", { label: item.server.label })
          );
        }
        return "ok";
      } else if (
        (res.probe.status === "needs_fingerprint" ||
          res.probe.status === "fingerprint_changed") &&
        res.probe.pending_fingerprint
      ) {
        if (!quietBatch) {
          setFpDialog({
            serverId: item.server.id,
            serverLabel: item.server.label,
            host: item.server.host,
            port: item.server.port,
            fingerprint: res.probe.pending_fingerprint,
            expectedFingerprint: res.probe.expected_fingerprint,
            isChangedWarning: res.probe.status === "fingerprint_changed",
          });
        }
        return "needs_fingerprint";
      } else {
        if (!quietBatch) {
          showToast("error", `${item.server.label}: ${res.probe.message}`);
        }
        return "error";
      }
    } catch (err) {
      if (!quietBatch) {
        showToast(
          "error",
          t("overview.toast.inspectFailed", { error: String(err) })
        );
      }
      return "error";
    } finally {
      setInspectingIds((p) => ({ ...p, [id]: false }));
    }
  };

  const handleInspectAll = async () => {
    if (servers.length === 0) return;
    const readyList = servers.filter(
      (s) => s.server.last_status !== "needs_credentials"
    );
    const skippedMissingCreds = servers.length - readyList.length;

    if (readyList.length === 0) {
      showToast("info", t("overview.toast.allMissingCreds"));
      return;
    }

    setBatchProgress({ done: 0, total: readyList.length });
    const CONCURRENCY = 3;
    let cursor = 0;
    let completed = 0;
    let needsFingerprintCount = 0;

    const worker = async () => {
      while (cursor < readyList.length) {
        const currentIndex = cursor++;
        const item = readyList[currentIndex];
        const outcome = await handleInspectOne(item, false, true);
        if (outcome === "needs_fingerprint") {
          needsFingerprintCount += 1;
        }
        completed += 1;
        setBatchProgress({ done: completed, total: readyList.length });
      }
    };

    await Promise.all(
      Array.from(
        { length: Math.min(CONCURRENCY, readyList.length) },
        () => worker()
      )
    );
    await loadServers();
    setBatchProgress(null);

    const extras: string[] = [];
    if (skippedMissingCreds > 0) {
      extras.push(
        t("overview.toast.batchSkippedCreds", { count: skippedMissingCreds })
      );
    }
    if (needsFingerprintCount > 0) {
      extras.push(
        t("overview.toast.batchNeedsFp", { count: needsFingerprintCount })
      );
    }

    showToast(
      "info",
      extras.length > 0
        ? t("overview.toast.batchDoneWithExtras", {
            count: readyList.length,
            extras: extras.join("; "),
          })
        : t("overview.toast.batchDone", { count: readyList.length })
    );
  };

  const handleOpenDrawer = async (item: ServerOverview) => {
    try {
      const latest = await api.getLatestInspection(item.server.id);
      if (latest) {
        setActiveInspection(latest);
      } else {
        await handleInspectOne(item, true);
      }
    } catch (err) {
      showToast(
        "error",
        t("overview.toast.openDrawerFailed", { error: String(err) })
      );
    }
  };

  const handleOpenProviderUrl = async (url: string) => {
    try {
      await api.openExternalUrl(url);
    } catch (err) {
      showToast(
        "error",
        t("overview.toast.openUrlFailed", { error: String(err) })
      );
    }
  };

  const handleDelete = async (item: ServerOverview) => {
    if (!window.confirm(t("overview.confirmDelete", { label: item.server.label }))) {
      return;
    }
    try {
      await api.deleteServer(item.server.id);
      await loadServers();
      showToast("info", t("overview.toast.deleted", { label: item.server.label }));
    } catch (err) {
      showToast(
        "error",
        t("overview.toast.deleteFailed", { error: String(err) })
      );
    }
  };

  const handleImportResult = async (res: ImportResult) => {
    setImportErrors([]);
    await loadServers();

    const parts: string[] = [
      t("overview.toast.importAdded", { count: res.imported }),
    ];
    if ((res.recovered_existing ?? 0) > 0) {
      parts.push(
        t("overview.toast.importRecovered", {
          count: res.recovered_existing ?? 0,
        })
      );
    }
    if ((res.restored_keys ?? 0) > 0) {
      parts.push(
        t("overview.toast.importRestoredKeys", {
          count: res.restored_keys ?? 0,
        })
      );
    }
    if ((res.restored_passwords ?? 0) > 0) {
      parts.push(
        t("overview.toast.importRestoredPasswords", {
          count: res.restored_passwords ?? 0,
        })
      );
    }
    if (res.duplicates > 0) {
      parts.push(
        t("overview.toast.importDuplicates", { count: res.duplicates })
      );
    }
    if (res.invalid > 0) {
      parts.push(t("overview.toast.importInvalid", { count: res.invalid }));
    }
    const suffix =
      res.needs_credentials > 0
        ? t("overview.toast.importNeedsCreds", { count: res.needs_credentials })
        : "";

    if (res.errors.length > 0) {
      setImportErrors(res.errors);
    }

    showToast(
      res.imported > 0 || (res.recovered_existing ?? 0) > 0
        ? "success"
        : res.invalid > 0
        ? "error"
        : "info",
      t("overview.toast.importSummary", {
        parts: parts.join(", "),
        suffix,
      })
    );
  };

  const submitImportedItems = async (parsed: ImportServerItem[]) => {
    setImportErrors([]);
    if (parsed.length === 0) {
      showToast("info", t("overview.toast.importEmpty"));
      return;
    }
    const res = await api.importServers(parsed);
    await handleImportResult(res);
  };

  const processImportBytes = async (filename: string, bytes: Uint8Array) => {
    const decoded = decodeImportBytes(bytes);
    if (isEncryptedBackupText(decoded)) {
      setPendingEncryptedImport({ filename, content: decoded });
      return;
    }
    if (filename.toLowerCase().endsWith(".vpsbak")) {
      throw new Error(t("overview.toast.importCorruptBak"));
    }
    const parsed = parseImportText(filename, decoded);
    await submitImportedItems(parsed);
  };

  const handleImportClick = async () => {
    const isTauri =
      typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    if (isTauri) {
      try {
        const picked = await api.pickImportFile();
        if (!picked) return;
        await processImportBytes(
          picked.filename,
          base64ToBytes(picked.content_base64)
        );
      } catch (err) {
        showToast(
          "error",
          t("overview.toast.importFailed", { error: String(err) })
        );
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handleImportFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      await processImportBytes(file.name, new Uint8Array(buf));
    } catch (err) {
      showToast(
        "error",
        t("overview.toast.importFailed", { error: String(err) })
      );
    } finally {
      e.target.value = "";
    }
  };

  const onlineCount = servers.filter(
    (s) => s.server.last_status === "online"
  ).length;
  const alertCount = servers.filter((s) => computeUrgencyScore(s) >= 70).length;
  const totalSecurity = servers.reduce(
    (acc, s) => acc + (s.latest_sanitized?.security_updates ?? 0),
    0
  );
  const expiringSoonCount = servers.filter((s) => {
    const d = daysUntilExpiry(s.server.expires_at);
    return d !== null && d <= 30;
  }).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {t("overview.title")}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t("overview.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".vpsbak,.json,.csv"
            onChange={handleImportFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={batchInspecting}
            onClick={handleImportClick}
            title={t("overview.btnImportTitle")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <Upload className="h-4 w-4 text-slate-600" />
            {t("overview.btnImport")}
          </button>
          <button
            type="button"
            disabled={servers.length === 0 || batchInspecting}
            onClick={() => setExportModalOpen(true)}
            title={t("overview.btnExportTitle")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-blue-600" />
            {t("overview.btnExport")}
          </button>
          <button
            type="button"
            disabled={batchInspecting || servers.length === 0}
            onClick={handleInspectAll}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            {batchInspecting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {batchProgress
              ? t("overview.btnInspectingProgress", {
                  done: batchProgress.done,
                  total: batchProgress.total,
                })
              : t("overview.btnInspectAll")}
          </button>
          <button
            type="button"
            disabled={batchInspecting}
            onClick={() => {
              setEditingServer(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {t("overview.btnAddServer")}
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            toast.type === "error"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-blue-200 bg-blue-50 text-blue-800"
          }`}
        >
          {toast.type === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Missing local private keys warning on export */}
      {exportMissingKeys.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center justify-between gap-2 font-semibold text-amber-900">
            <span>
              {t("overview.missingKeysTitle", {
                count: exportMissingKeys.length,
              })}
            </span>
            <button
              type="button"
              onClick={() => setExportMissingKeys([])}
              className="shrink-0 text-amber-700 underline hover:text-amber-900"
            >
              {t("common.gotIt")}
            </button>
          </div>
          <p className="mt-1 leading-relaxed text-amber-900/90">
            {t("overview.missingKeysDesc", {
              labels: exportMissingKeys.join(", "),
            })}
          </p>
        </div>
      )}

      {/* Detailed per-row import errors (if any) */}
      {importErrors.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span>
              {t("overview.importErrorsTitle", { count: importErrors.length })}
            </span>
            <button
              type="button"
              onClick={() => setImportErrors([])}
              className="text-amber-700 underline hover:text-amber-900"
            >
              {t("common.close")}
            </button>
          </div>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
            {importErrors.slice(0, 10).map((msg, i) => (
              <li key={i}>{msg}</li>
            ))}
            {importErrors.length > 10 && (
              <li>
                {t("overview.importErrorsMore", {
                  count: importErrors.length - 10,
                })}
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Health Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            {t("overview.summary.online")}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600">
              {onlineCount}
            </span>
            <span className="text-xs text-slate-400">
              {t("overview.summary.onlineUnit", { total: servers.length })}
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            {t("overview.summary.alerts")}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold ${
                alertCount > 0 ? "text-rose-600" : "text-slate-900"
              }`}
            >
              {alertCount}
            </span>
            <span className="text-xs text-slate-400">
              {t("overview.summary.alertsUnit")}
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            {t("overview.summary.security")}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold ${
                totalSecurity > 0 ? "text-amber-600" : "text-slate-900"
              }`}
            >
              {totalSecurity}
            </span>
            <span className="text-xs text-slate-400">
              {t("overview.summary.securityUnit")}
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            {t("overview.summary.expiring")}
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span
              className={`text-2xl font-bold ${
                expiringSoonCount > 0 ? "text-amber-600" : "text-slate-900"
              }`}
            >
              {expiringSoonCount}
            </span>
            <span className="text-xs text-slate-400">
              {t("overview.summary.expiringUnit")}
            </span>
          </div>
        </div>
      </div>

      {/* Sort Toggle Bar */}
      {servers.length > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            {t("overview.sortCurrent")}
            <strong className="text-slate-700">
              {sortByUrgency
                ? t("overview.sortUrgency")
                : t("overview.sortAdded")}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setSortByUrgency((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sortByUrgency
              ? t("overview.sortSwitchToAdded")
              : t("overview.sortSwitchToUrgency")}
          </button>
        </div>
      )}

      {/* Server List */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : servers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Server className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-semibold text-slate-800">
            {t("overview.emptyTitle")}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {t("overview.emptyDesc")}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingServer(null);
              setModalOpen(true);
            }}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            {t("overview.emptyAction")}
          </button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayedServers.map((item) => {
            const st =
              STATUS_BADGE[item.server.last_status] ?? STATUS_BADGE.unknown;
            const dec = item.latest_decision
              ? DECISION_BADGE[item.latest_decision.decision] ??
                DECISION_BADGE.snapshot_first
              : null;
            const san = item.latest_sanitized;
            const busy = Boolean(inspectingIds[item.server.id]);
            const expDays = daysUntilExpiry(item.server.expires_at);
            const urgency = computeUrgencyScore(item);

            return (
              <div
                key={item.server.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-sm transition hover:border-slate-300 ${
                  urgency >= 80
                    ? "border-rose-300 ring-1 ring-rose-100"
                    : "border-slate-200"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-base font-semibold text-slate-900">
                          {item.server.label}
                        </h3>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
                          {item.server.anon_id}
                        </span>
                        {item.server.region_tag && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                            <MapPin className="h-3 w-3 text-slate-400" />
                            {item.server.region_tag}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
                        <span>
                          {item.server.username}@{item.server.host}:
                          {item.server.port}
                        </span>
                        {item.server.monthly_price && (
                          <span className="font-sans text-[11px] text-slate-400">
                            · {item.server.monthly_price}
                          </span>
                        )}
                        {item.server.provider_url && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenProviderUrl(item.server.provider_url!)
                            }
                            className="inline-flex items-center gap-0.5 font-sans text-[11px] text-blue-600 hover:underline"
                          >
                            {t("overview.card.console")}
                            <ExternalLink className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}
                      >
                        {t(st.key)}
                      </span>
                      {dec && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${dec.cls}`}
                        >
                          {t(dec.key)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Asset Expiry, Auth Mode & Security Score Badges */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                        item.server.auth_type === "private_key"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <KeyRound className="h-3 w-3" />
                      {item.server.auth_type === "private_key"
                        ? t("overview.card.authKey")
                        : t("overview.card.authPassword")}
                    </span>
                    {expDays !== null && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                          expDays <= 7
                            ? "bg-rose-100 text-rose-700"
                            : expDays <= 30
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <CalendarClock className="h-3 w-3" />
                        {expDays < 0
                          ? t("overview.card.expiredDays", {
                              days: Math.abs(expDays),
                            })
                          : expDays === 0
                          ? t("overview.card.expiresToday")
                          : t("overview.card.expiresIn", {
                              days: expDays,
                              date: item.server.expires_at ?? "",
                            })}
                      </span>
                    )}
                    {san?.security_baseline && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium ${
                          san.security_baseline.security_score >= 80
                            ? "bg-emerald-50 text-emerald-700"
                            : san.security_baseline.security_score >= 55
                            ? "bg-amber-50 text-amber-800"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {t("overview.card.securityScore", {
                          score: san.security_baseline.security_score,
                        })}
                      </span>
                    )}
                    {(san?.security_baseline?.control_panels?.length ?? 0) >
                      0 && (
                      <span
                        title={t("overview.card.panelTooltip")}
                        className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 font-medium text-orange-800"
                      >
                        {t("overview.card.panelBadge", {
                          panels: san!.security_baseline!.control_panels!
                            .map((p) => translatePanelName(p, t))
                            .join(" / "),
                        })}
                      </span>
                    )}
                  </div>

                  {san ? (
                    <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                      <div>
                        <div className="text-slate-400">
                          {t("overview.card.os")}
                        </div>
                        <div className="mt-0.5 font-medium text-slate-800">
                          {san.distro} {san.distro_version}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">
                          {t("overview.card.updates")}
                        </div>
                        <div className="mt-0.5 font-medium text-slate-800">
                          {san.upgradable_packages} /{" "}
                          <span
                            className={
                              san.security_updates > 0
                                ? "text-rose-600"
                                : "text-slate-600"
                            }
                          >
                            {san.security_updates}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center gap-1 text-slate-400">
                          <HardDrive className="h-3 w-3" />
                          {t("overview.card.diskFree")}
                        </div>
                        <div className="mt-0.5 font-medium text-slate-800">
                          {san.disk_root_free_gb} GB
                        </div>
                      </div>
                    </div>
                  ) : item.server.last_status === "needs_credentials" ? (
                    <div className="mt-3.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2.5 text-xs text-amber-800">
                      {item.server.auth_type === "private_key"
                        ? t("overview.card.missingKeyHint")
                        : t("overview.card.missingPasswordHint")}
                    </div>
                  ) : (
                    <div className="mt-3.5 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                      {t("overview.card.notInspectedHint")}
                    </div>
                  )}

                  {item.latest_decision && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {item.latest_decision.summary}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      disabled={batchInspecting || busy}
                      onClick={() => {
                        setEditingServer(item.server);
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {t("overview.card.edit")}
                    </button>
                    {item.server.last_status !== "needs_credentials" && (
                      <button
                        type="button"
                        disabled={batchInspecting || busy}
                        onClick={() =>
                          setKeyWizardState({
                            server: item.server,
                            passwordAuthStatus:
                              san?.security_baseline?.ssh_password_auth,
                          })
                        }
                        title={
                          item.server.auth_type !== "private_key"
                            ? t("overview.card.switchToKeyTitle")
                            : t("overview.card.manageKeyTitle")
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium disabled:opacity-40 ${
                          item.server.auth_type !== "private_key"
                            ? "text-emerald-700 hover:bg-emerald-50"
                            : san?.security_baseline?.ssh_password_auth ===
                              "yes"
                            ? "text-amber-700 hover:bg-amber-50"
                            : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        }`}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        {item.server.auth_type !== "private_key"
                          ? t("overview.card.switchToKey")
                          : san?.security_baseline?.ssh_password_auth === "yes"
                          ? t("overview.card.disablePassword")
                          : t("overview.card.keySecurity")}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={batchInspecting || busy}
                      onClick={() => handleDelete(item)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {t("overview.card.delete")}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.server.last_status === "needs_credentials" ? (
                      <button
                        type="button"
                        disabled={batchInspecting}
                        onClick={() => {
                          setEditingServer(item.server);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {item.server.auth_type === "private_key"
                          ? t("overview.card.fillKey")
                          : t("overview.card.fillPassword")}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busy || batchInspecting}
                          onClick={() => handleInspectOne(item, true)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Activity className="h-3.5 w-3.5" />
                          )}
                          {busy
                            ? t("overview.card.inspecting")
                            : t("overview.card.inspect")}
                        </button>
                        <button
                          type="button"
                          disabled={batchInspecting}
                          onClick={() => handleOpenDrawer(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                          {t("overview.card.viewAdvice")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AddServerModal
        open={modalOpen}
        editingServer={editingServer}
        onClose={() => {
          setModalOpen(false);
          setEditingServer(null);
        }}
        onSaved={handleServerSaved}
      />

      {fpDialog && (
        <FingerprintDialog
          open={true}
          serverLabel={fpDialog.serverLabel}
          host={fpDialog.host}
          port={fpDialog.port}
          fingerprint={fpDialog.fingerprint}
          expectedFingerprint={fpDialog.expectedFingerprint}
          isChangedWarning={fpDialog.isChangedWarning}
          onCancel={() => setFpDialog(null)}
          onConfirm={handleConfirmFingerprint}
        />
      )}

      <DecisionDrawer
        inspection={activeInspection}
        onClose={() => setActiveInspection(null)}
        onUpdated={(updated) => {
          setActiveInspection(updated);
          loadServers();
        }}
        onOpenSshKeyWizard={(serverId, pwStatus) => {
          const found = servers.find((s) => s.server.id === serverId);
          if (found) {
            setKeyWizardState({
              server: found.server,
              passwordAuthStatus:
                pwStatus ??
                found.latest_sanitized?.security_baseline?.ssh_password_auth,
            });
          }
        }}
      />

      <SshKeyWizardModal
        server={keyWizardState?.server ?? null}
        initialPasswordAuthStatus={keyWizardState?.passwordAuthStatus}
        onClose={() => setKeyWizardState(null)}
        onUpdated={(msg) => {
          loadServers();
          showToast("success", msg);
        }}
        onReinspect={async (serverId) => {
          const res = await api.inspectServer(serverId);
          await loadServers();
          if (res.inspection) {
            setActiveInspection((cur) =>
              cur && cur.server_id === serverId ? res.inspection : cur
            );
            const score =
              res.inspection.sanitized_payload.security_baseline
                ?.security_score;
            showToast(
              "success",
              score != null
                ? t("overview.toast.reinspectWithScore", { score })
                : t("overview.toast.reinspectNoScore")
            );
          } else {
            throw new Error(res.probe.message);
          }
        }}
      />

      <EncryptedExportModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        onExported={(res) => {
          const allMissing = [
            ...res.missing_key_labels,
            ...(res.missing_password_labels ?? []),
          ];
          setExportMissingKeys(allMissing);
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
          if (allMissing.length > 0) {
            showToast(
              "info",
              t("overview.toast.exportSuccessMissing", {
                path: res.saved_path,
                total: res.total_servers,
                keySummary,
                missing: allMissing.length,
              })
            );
          } else {
            showToast(
              "success",
              t("overview.toast.exportSuccess", {
                path: res.saved_path,
                total: res.total_servers,
                keySummary,
              })
            );
          }
        }}
      />

      <EncryptedImportModal
        pendingFile={pendingEncryptedImport}
        onClose={() => setPendingEncryptedImport(null)}
        onImported={handleImportResult}
      />
    </div>
  );
};
