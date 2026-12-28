import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  FolderOpen,
  KeyRound,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
  XCircle,
} from "lucide-react";
import { api } from "../api";
import { useI18n, type TranslationKey } from "../i18n";
import type {
  DisablePasswordAuthResult,
  ServerRecord,
  SetupSshKeyResult,
  VerifySshKeyResult,
} from "../types";

interface Props {
  server: ServerRecord | null;
  initialPasswordAuthStatus?: string;
  onClose: () => void;
  onUpdated: (message: string) => void;
  onReinspect?: (serverId: number) => Promise<void>;
}

const QUICK_VERIFY_COMMANDS: Array<{ labelKey: TranslationKey; cmd: string }> = [
  { labelKey: "sshKey.quick.identity", cmd: "whoami && id" },
  { labelKey: "sshKey.quick.uptime", cmd: "uptime && uname -sr" },
  {
    labelKey: "sshKey.quick.authKeys",
    cmd: "ls -la ~/.ssh/authorized_keys && wc -l ~/.ssh/authorized_keys",
  },
  { labelKey: "sshKey.quick.disk", cmd: "df -h /" },
];

export const SshKeyWizardModal: React.FC<Props> = ({
  server,
  initialPasswordAuthStatus,
  onClose,
  onUpdated,
  onReinspect,
}) => {
  const { t } = useI18n();
  const [activeServer, setActiveServer] = useState<ServerRecord | null>(server);
  const [mode, setMode] = useState<"generate" | "existing">("generate");
  const [existingKeyPath, setExistingKeyPath] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [showPassphraseOpt, setShowPassphraseOpt] = useState(false);
  const [showRotateForm, setShowRotateForm] = useState(false);

  const [step1Busy, setStep1Busy] = useState(false);
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [step1Result, setStep1Result] = useState<SetupSshKeyResult | null>(null);

  // Live SSH key login verification window state
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyCmd, setVerifyCmd] = useState("");
  const [verifyResult, setVerifyResult] = useState<VerifySshKeyResult | null>(
    null
  );
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);

  const [passwordAuthStatus, setPasswordAuthStatus] = useState<string>(
    initialPasswordAuthStatus ?? "unknown"
  );
  const [step2Confirmed, setStep2Confirmed] = useState(false);
  const [step2Busy, setStep2Busy] = useState(false);
  const [step2Error, setStep2Error] = useState<string | null>(null);
  const [step2Result, setStep2Result] =
    useState<DisablePasswordAuthResult | null>(null);

  const [reinspecting, setReinspecting] = useState(false);
  const [reinspectDone, setReinspectDone] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    setActiveServer(server);
    setMode("generate");
    setExistingKeyPath("");
    setPassphrase("");
    setShowPassphraseOpt(false);
    setShowRotateForm(false);
    setStep1Busy(false);
    setStep1Error(null);
    setStep1Result(null);
    setVerifyOpen(false);
    setVerifyBusy(false);
    setVerifyCmd("");
    setVerifyResult(null);
    setVerifyError(null);
    setCopiedCli(false);
    setPasswordAuthStatus(initialPasswordAuthStatus ?? "unknown");
    setStep2Confirmed(false);
    setStep2Busy(false);
    setStep2Error(null);
    setStep2Result(null);
    setReinspecting(false);
    setReinspectDone(false);
    setCopiedPath(false);
  }, [server?.id, initialPasswordAuthStatus]);

  if (!activeServer) return null;

  const isTauri =
    typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
  const isPrivateKeyReady =
    activeServer.auth_type === "private_key" &&
    Boolean(activeServer.private_key_path?.trim());
  const needsFingerprintFirst = !activeServer.host_key_fingerprint;
  const isBusy = step1Busy || step2Busy || reinspecting || verifyBusy;
  const currentKeyPath =
    step1Result?.private_key_path ?? activeServer.private_key_path ?? "";
  const liveVerifiedOk = Boolean(
    !verifyBusy && verifyResult?.connected && verifyResult.exit_code === 0
  );

  const runLiveKeyVerification = async (
    targetServerId: number,
    customCmd?: string | null
  ) => {
    setVerifyOpen(true);
    setVerifyBusy(true);
    setVerifyError(null);
    try {
      const res = await api.verifySshKeyLogin(
        targetServerId,
        customCmd ?? null
      );
      setVerifyResult(res);
      if (!res.connected) {
        setStep2Confirmed(false);
      }
    } catch (err) {
      setVerifyError(String(err));
    } finally {
      setVerifyBusy(false);
    }
  };

  const handlePickExistingKey = async () => {
    try {
      const picked = await api.pickPrivateKeyFile();
      if (picked) {
        setExistingKeyPath(picked);
        setStep1Error(null);
      }
    } catch (err) {
      setStep1Error(t("sshKey.errPickKey", { error: String(err) }));
    }
  };

  const handleCopyPath = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleCopyCli = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCli(true);
      setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleOpenKeysDir = async () => {
    try {
      await api.openSshKeysDir();
    } catch (err) {
      setStep1Error(t("sshKey.errOpenKeysDir", { error: String(err) }));
    }
  };

  const handleSetupKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "existing" && !existingKeyPath.trim()) {
      setStep1Error(t("sshKey.errNoExistingKey"));
      return;
    }

    setStep1Busy(true);
    setStep1Error(null);
    setVerifyResult(null);
    setVerifyError(null);
    setStep2Confirmed(false);
    try {
      const res = await api.setupSshKeyLogin(
        activeServer.id,
        mode,
        mode === "existing" ? existingKeyPath.trim() : null,
        passphrase || null
      );
      setStep1Result(res);
      setActiveServer(res.server);
      setShowRotateForm(false);
      setPassphrase("");
      if (res.password_auth_status && res.password_auth_status !== "unknown") {
        setPasswordAuthStatus(res.password_auth_status);
      }
      onUpdated(t("sshKey.toastKeyReady", { label: res.server.label }));
      // Automatically open and run the visible SSH key login verification console
      void runLiveKeyVerification(res.server.id, null);
    } catch (err) {
      setStep1Error(String(err));
    } finally {
      setStep1Busy(false);
    }
  };

  const handleDisablePasswordAuth = async () => {
    setStep2Busy(true);
    setStep2Error(null);
    try {
      const res = await api.disableSshPasswordAuth(activeServer.id);
      setStep2Result(res);
      setPasswordAuthStatus(res.effective_password_auth);
      onUpdated(
        res.effective_password_auth === "no"
          ? t("sshKey.toastPwDisabled", { label: activeServer.label })
          : t("sshKey.toastPwWritten", { label: activeServer.label })
      );
    } catch (err) {
      setStep2Error(String(err));
    } finally {
      setStep2Busy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  {t("sshKey.title")}
                </h2>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {activeServer.label}
                </span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
                  {activeServer.anon_id}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-xs text-slate-500">
                {activeServer.username}@{activeServer.host}:{activeServer.port}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {needsFingerprintFirst && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <div className="font-semibold">{t("sshKey.needFpTitle")}</div>
                <p className="mt-0.5 leading-relaxed">
                  {t("sshKey.needFpDesc")}
                </p>
              </div>
            </div>
          )}

          {/* STEP 1 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    isPrivateKeyReady
                      ? "bg-emerald-600 text-white"
                      : "bg-blue-600 text-white"
                  }`}
                >
                  {isPrivateKeyReady ? <Check className="h-3.5 w-3.5" /> : "1"}
                </span>
                <h3 className="text-sm font-semibold text-slate-900">
                  {t("sshKey.step1Title")}
                </h3>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  isPrivateKeyReady
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-blue-50 text-blue-700"
                }`}
              >
                {isPrivateKeyReady
                  ? t("sshKey.step1Ready")
                  : t("sshKey.step1Pending")}
              </span>
            </div>

            {isPrivateKeyReady && !showRotateForm ? (
              <div className="mt-3 space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    {step1Result
                      ? step1Result.message
                      : t("sshKey.step1ReadyDefault")}
                  </div>

                  {currentKeyPath && (
                    <div className="mt-2.5 rounded-lg border border-emerald-200/80 bg-white/90 p-2.5">
                      <div className="text-[11px] text-slate-500">
                        {t("sshKey.localKeyPath")}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                        <code className="break-all font-mono text-[11px] text-slate-800">
                          {currentKeyPath}
                        </code>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyPath(currentKeyPath)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                          >
                            {copiedPath ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" />
                                {t("common.copied")}
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                {t("sshKey.copyPath")}
                              </>
                            )}
                          </button>
                          {isTauri && (
                            <button
                              type="button"
                              onClick={handleOpenKeysDir}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                            >
                              <FolderOpen className="h-3 w-3 text-blue-600" />
                              {t("sshKey.openKeysDir")}
                            </button>
                          )}
                        </div>
                      </div>
                      {step1Result?.public_key_fingerprint && (
                        <div className="mt-1.5 font-mono text-[11px] text-slate-500">
                          {t("sshKey.pubFingerprint", {
                            fp: step1Result.public_key_fingerprint,
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-900">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>{t("sshKey.backupNotice")}</span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setShowRotateForm(true);
                      setStep1Error(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {t("sshKey.rotateBtn")}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSetupKey} className="mt-3 space-y-3.5">
                {/* Mode selector */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setMode("generate");
                      setPassphrase("");
                      setShowPassphraseOpt(false);
                      setStep1Error(null);
                    }}
                    className={`rounded-xl border p-3 text-left transition ${
                      mode === "generate"
                        ? "border-blue-500 bg-blue-50/70 ring-1 ring-blue-200"
                        : "border-slate-200 bg-slate-50/50 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">
                        {t("sshKey.modeGenerateTitle")}
                      </span>
                      <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-medium text-white">
                        {t("sshKey.modeGenerateBadge")}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                      {t("sshKey.modeGenerateDesc")}
                    </p>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setMode("existing");
                      setPassphrase("");
                      setShowPassphraseOpt(false);
                      setStep1Error(null);
                    }}
                    className={`rounded-xl border p-3 text-left transition ${
                      mode === "existing"
                        ? "border-blue-500 bg-blue-50/70 ring-1 ring-blue-200"
                        : "border-slate-200 bg-slate-50/50 hover:border-slate-300"
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900">
                      {t("sshKey.modeExistingTitle")}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                      {t("sshKey.modeExistingDesc")}
                    </p>
                  </button>
                </div>

                {mode === "existing" && (
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        {t("sshKey.existingPathLabel")}
                      </label>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={existingKeyPath}
                          onChange={(e) => setExistingKeyPath(e.target.value)}
                          placeholder={t("sshKey.existingPathPlaceholder")}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                        />
                        {isTauri && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={handlePickExistingKey}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
                            {t("common.browseShort")}
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        {t("sshKey.existingPassphraseLabel")}
                      </label>
                      <input
                        type="password"
                        value={passphrase}
                        onChange={(e) => setPassphrase(e.target.value)}
                        placeholder={t("sshKey.existingPassphrasePlaceholder")}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                {mode === "generate" && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowPassphraseOpt((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700"
                    >
                      {showPassphraseOpt ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      {t("sshKey.genPassphraseToggle")}
                    </button>
                    {showPassphraseOpt && (
                      <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                        <input
                          type="password"
                          value={passphrase}
                          onChange={(e) => setPassphrase(e.target.value)}
                          placeholder={t("sshKey.genPassphrasePlaceholder")}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          {t("sshKey.genPassphraseHint")}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Safety Guarantee */}
                <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-blue-900">
                  <strong>{t("sshKey.antiLockoutTitle")}</strong>
                  {t("sshKey.antiLockoutDesc")}
                </div>

                {step1Error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                    {step1Error}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2">
                  {isPrivateKeyReady && showRotateForm && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setShowRotateForm(false);
                        setStep1Error(null);
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      {t("sshKey.cancelRotate")}
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isBusy || needsFingerprintFirst}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                  >
                    {step1Busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t("sshKey.step1Busy")}
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" />
                        {mode === "generate"
                          ? t("sshKey.step1SubmitGenerate")
                          : t("sshKey.step1SubmitExisting")}
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* STEP 2: LIVE SSH KEY LOGIN VERIFICATION WINDOW */}
          <div
            className={`rounded-2xl border p-4 transition ${
              isPrivateKeyReady
                ? "border-slate-200 bg-white shadow-sm"
                : "border-dashed border-slate-200 bg-slate-50/60 opacity-80"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    liveVerifiedOk
                      ? "bg-emerald-600 text-white"
                      : isPrivateKeyReady
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-300 text-white"
                  }`}
                >
                  {liveVerifiedOk ? <Check className="h-3.5 w-3.5" /> : "2"}
                </span>
                <h3 className="text-sm font-semibold text-slate-900">
                  {t("sshKey.step2Title")}
                </h3>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  liveVerifiedOk
                    ? "bg-emerald-100 text-emerald-800"
                    : verifyResult && !verifyResult.connected
                    ? "bg-rose-100 text-rose-800"
                    : !isPrivateKeyReady
                    ? "bg-slate-200 text-slate-600"
                    : "bg-indigo-50 text-indigo-700"
                }`}
              >
                {liveVerifiedOk
                  ? t("sshKey.step2Passed", {
                      ms: verifyResult?.latency_ms ?? 0,
                    })
                  : verifyResult && !verifyResult.connected
                  ? t("sshKey.step2Failed")
                  : !isPrivateKeyReady
                  ? t("sshKey.step2Locked")
                  : t("sshKey.step2Recommend")}
              </span>
            </div>

            {!isPrivateKeyReady ? (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <Terminal className="h-4 w-4 shrink-0 text-slate-400" />
                <span>{t("sshKey.step2LockedHint")}</span>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <span>
                    {t("sshKey.step2DescLead")}
                    <strong>{t("sshKey.step2DescStrong")}</strong>
                    {t("sshKey.step2DescTail")}
                  </span>
                  <button
                    type="button"
                    disabled={isBusy || needsFingerprintFirst}
                    onClick={() => runLiveKeyVerification(activeServer.id, null)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {verifyBusy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {t("sshKey.step2Verifying")}
                      </>
                    ) : (
                      <>
                        <Terminal className="h-3.5 w-3.5" />
                        {verifyOpen
                          ? t("sshKey.step2Rerun")
                          : t("sshKey.step2Open")}
                      </>
                    )}
                  </button>
                </div>

                {verifyOpen && (
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-inner">
                    {/* Terminal Header Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/90 px-3.5 py-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block h-2.5 w-2.5 rounded-full ${
                            verifyBusy
                              ? "animate-pulse bg-amber-400"
                              : liveVerifiedOk
                              ? "bg-emerald-400"
                              : verifyError ||
                                (verifyResult && !verifyResult.connected)
                              ? "bg-rose-400"
                              : "bg-slate-500"
                          }`}
                        />
                        <span className="font-mono text-slate-300">
                          {activeServer.username}@{activeServer.host}:
                          {activeServer.port}
                        </span>
                        <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                          auth=publickey
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                        {verifyResult && (
                          <>
                            <span>
                              {t("sshKey.step2Latency", {
                                ms: verifyResult.latency_ms,
                              })}
                            </span>
                            {verifyResult.exit_code !== null && (
                              <span
                                className={
                                  verifyResult.exit_code === 0
                                    ? "text-emerald-400"
                                    : "text-amber-400"
                                }
                              >
                                exit {verifyResult.exit_code}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Terminal Body */}
                    <div className="space-y-2.5 p-3.5 font-mono text-[11px]">
                      {verifyBusy && (
                        <div className="flex items-center gap-2 rounded-lg border border-indigo-500/30 bg-indigo-950/50 px-2.5 py-1.5 text-indigo-200">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                          <span>
                            {verifyResult
                              ? t("sshKey.step2RunningCmd")
                              : t("sshKey.step2Connecting")}
                          </span>
                        </div>
                      )}

                      {verifyError && (
                        <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/60 p-2.5 text-rose-200">
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                          <span className="whitespace-pre-wrap break-all">
                            {verifyError}
                          </span>
                        </div>
                      )}

                      {verifyResult && (
                        <>
                          {verifyResult.connected ? (
                            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-2.5 py-1.5 text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              <span>{t("sshKey.step2OkBanner")}</span>
                            </div>
                          ) : (
                            <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-950/60 p-2.5 text-rose-200">
                              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                              <div className="space-y-1">
                                <div className="font-semibold text-rose-300">
                                  {t("sshKey.step2FailTitle")}
                                </div>
                                <div className="whitespace-pre-wrap break-all text-rose-200/90">
                                  {verifyResult.error ??
                                    t("sshKey.step2FailUnknown")}
                                </div>
                              </div>
                            </div>
                          )}

                          {verifyResult.host_fingerprint && (
                            <div className="text-[10px] text-slate-400">
                              {t("sshKey.step2MatchedFp", {
                                fp: verifyResult.host_fingerprint,
                              })}
                            </div>
                          )}

                          {verifyResult.connected && (
                            <div className="max-h-40 overflow-auto rounded-lg bg-black/50 p-2.5 leading-relaxed">
                              <div className="text-indigo-300">
                                $ {verifyResult.command}
                              </div>
                              {verifyResult.stdout ? (
                                <pre className="mt-1 whitespace-pre-wrap break-all text-emerald-200">
                                  {verifyResult.stdout}
                                </pre>
                              ) : (
                                <div className="mt-1 text-slate-500">
                                  {t("common.noStdout")}
                                </div>
                              )}
                              {verifyResult.stderr && (
                                <pre className="mt-1 whitespace-pre-wrap break-all text-amber-300">
                                  {verifyResult.stderr}
                                </pre>
                              )}
                            </div>
                          )}

                          {/* Quick Safe Verification Buttons */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="font-sans text-[11px] text-slate-400">
                              {t("sshKey.step2QuickLabel")}
                            </span>
                            {QUICK_VERIFY_COMMANDS.map((q) => (
                              <button
                                key={q.cmd}
                                type="button"
                                disabled={verifyBusy}
                                onClick={() => {
                                  setVerifyCmd(q.cmd);
                                  void runLiveKeyVerification(
                                    activeServer.id,
                                    q.cmd
                                  );
                                }}
                                className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 font-sans text-[11px] text-slate-200 hover:border-indigo-400 hover:text-white disabled:opacity-50"
                              >
                                {t(q.labelKey)}
                              </button>
                            ))}
                          </div>

                          {/* Custom Safe Command Test Input */}
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              disabled={verifyBusy}
                              value={verifyCmd}
                              onChange={(e) => setVerifyCmd(e.target.value)}
                              onKeyDown={(e) => {
                                if (
                                  e.key === "Enter" &&
                                  !verifyBusy &&
                                  verifyCmd.trim()
                                ) {
                                  e.preventDefault();
                                  void runLiveKeyVerification(
                                    activeServer.id,
                                    verifyCmd.trim()
                                  );
                                }
                              }}
                              placeholder={t("sshKey.step2CmdPlaceholder")}
                              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={verifyBusy || !verifyCmd.trim()}
                              onClick={() =>
                                runLiveKeyVerification(
                                  activeServer.id,
                                  verifyCmd.trim()
                                )
                              }
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 font-sans text-[11px] font-medium text-slate-100 hover:bg-indigo-600 disabled:opacity-50"
                            >
                              {verifyBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Play className="h-3 w-3" />
                              )}
                              {t("sshKey.step2RunTest")}
                            </button>
                          </div>

                          {/* External Terminal CLI Command for User Peace of Mind */}
                          {verifyResult.ssh_cli_command && (
                            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-sans text-[10px] text-slate-400">
                                  {t("sshKey.step2CliHint")}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyCli(verifyResult.ssh_cli_command)
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-sans text-[10px] text-slate-200 hover:bg-slate-700"
                                >
                                  {copiedCli ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-400" />
                                      {t("sshKey.step2CliCopied")}
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      {t("sshKey.step2CliCopy")}
                                    </>
                                  )}
                                </button>
                              </div>
                              <code className="mt-1 block break-all text-[10px] text-slate-300">
                                {verifyResult.ssh_cli_command}
                              </code>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* STEP 3 */}
          <div
            className={`rounded-2xl border p-4 transition ${
              isPrivateKeyReady
                ? "border-slate-200 bg-white shadow-sm"
                : "border-dashed border-slate-200 bg-slate-50/60 opacity-80"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    passwordAuthStatus === "no"
                      ? "bg-emerald-600 text-white"
                      : isPrivateKeyReady
                      ? "bg-amber-500 text-white"
                      : "bg-slate-300 text-white"
                  }`}
                >
                  {passwordAuthStatus === "no" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    "3"
                  )}
                </span>
                <h3 className="text-sm font-semibold text-slate-900">
                  {t("sshKey.step3Title")}
                </h3>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  passwordAuthStatus === "no"
                    ? "bg-emerald-100 text-emerald-800"
                    : !isPrivateKeyReady
                    ? "bg-slate-200 text-slate-600"
                    : passwordAuthStatus === "yes"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {passwordAuthStatus === "no"
                  ? t("sshKey.step3DisabledBadge")
                  : !isPrivateKeyReady
                  ? t("sshKey.step2Locked")
                  : passwordAuthStatus === "yes"
                  ? t("sshKey.step3AllowedBadge")
                  : t("sshKey.step3OptionalBadge")}
              </span>
            </div>

            {!isPrivateKeyReady ? (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                <span>{t("sshKey.step3LockedHint")}</span>
              </div>
            ) : passwordAuthStatus === "no" ? (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                  {step2Result
                    ? step2Result.message
                    : t("sshKey.step3DisabledDefault")}
                </div>
                {step2Result?.backup_path && (
                  <div className="mt-1.5 font-mono text-[11px] text-emerald-800/80">
                    {t("sshKey.step3BackupPath", {
                      path: step2Result.backup_path,
                    })}
                  </div>
                )}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-emerald-800/90">
                    {reinspectDone
                      ? t("sshKey.step3ReinspectDone")
                      : t("sshKey.step3ReinspectHint")}
                  </span>
                  {onReinspect && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setReinspecting(true);
                        setStep2Error(null);
                        try {
                          await onReinspect(activeServer.id);
                          setReinspectDone(true);
                        } catch (err) {
                          setStep2Error(
                            t("sshKey.step3ReinspectFailed", {
                              error: String(err),
                            })
                          );
                        } finally {
                          setReinspecting(false);
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {reinspecting ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          {t("sshKey.step3Reinspecting")}
                        </>
                      ) : (
                        <>
                          <Activity className="h-3.5 w-3.5" />
                          {reinspectDone
                            ? t("sshKey.step3ReinspectAgain")
                            : t("sshKey.step3ReinspectBtn")}
                        </>
                      )}
                    </button>
                  )}
                </div>
                {step2Error && (
                  <div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
                    {step2Error}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {liveVerifiedOk ? (
                  <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      {t("sshKey.step3VerifiedOk", {
                        ms: verifyResult?.latency_ms ?? 0,
                      })}
                    </span>
                  </div>
                ) : !verifyBusy && verifyResult && !verifyResult.connected ? (
                  <div className="flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                    <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>{t("sshKey.step3VerifiedFail")}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>{t("sshKey.step3VerifySuggest")}</span>
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs text-slate-700">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    {t("sshKey.step3GuardTitle")}
                  </div>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-[11px] leading-relaxed text-slate-600">
                    <li>{t("sshKey.step3Guard1")}</li>
                    <li>{t("sshKey.step3Guard2")}</li>
                    <li>{t("sshKey.step3Guard3")}</li>
                    <li>{t("sshKey.step3Guard4")}</li>
                  </ol>
                </div>

                {step2Result && step2Result.effective_password_auth !== "no" && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    {step2Result.message}
                  </div>
                )}

                {step2Error && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                    {step2Error}
                  </div>
                )}

                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/50 px-3 py-2.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={step2Confirmed}
                    disabled={
                      isBusy || Boolean(verifyResult && !verifyResult.connected)
                    }
                    onChange={(e) => setStep2Confirmed(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500 disabled:opacity-50"
                  />
                  <span>{t("sshKey.step3ConfirmCheck")}</span>
                </label>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={
                      isBusy ||
                      !step2Confirmed ||
                      needsFingerprintFirst ||
                      Boolean(verifyResult && !verifyResult.connected)
                    }
                    onClick={handleDisablePasswordAuth}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50"
                  >
                    {step2Busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {t("sshKey.step3Busy")}
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        {t("sshKey.step3Submit")}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3.5">
          <span className="text-[11px] text-slate-400">
            {t("sshKey.footerNote")}
          </span>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            {t("sshKey.doneClose")}
          </button>
        </div>
      </div>
    </div>
  );
};
