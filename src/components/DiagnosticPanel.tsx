import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  HardDrive,
  KeyRound,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { api } from "../api";
import {
  translatePanelName,
  translateWarning,
  useI18n,
  type TranslationKey,
} from "../i18n";
import type {
  DiagnosticResult,
  ExecuteCommandResult,
  SecurityBaseline,
} from "../types";

interface Props {
  inspectionId: number;
  security?: SecurityBaseline;
  onOpenSshKeyWizard?: () => void;
}

const SCENARIOS: Array<{
  id: string;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  icon: typeof HardDrive;
}> = [
  {
    id: "disk_full",
    titleKey: "diag.scenario.disk_full.title",
    descKey: "diag.scenario.disk_full.desc",
    icon: HardDrive,
  },
  {
    id: "high_load",
    titleKey: "diag.scenario.high_load.title",
    descKey: "diag.scenario.high_load.desc",
    icon: Cpu,
  },
  {
    id: "service_down",
    titleKey: "diag.scenario.service_down.title",
    descKey: "diag.scenario.service_down.desc",
    icon: Activity,
  },
  {
    id: "reboot_check",
    titleKey: "diag.scenario.reboot_check.title",
    descKey: "diag.scenario.reboot_check.desc",
    icon: RotateCcw,
  },
];

const STATUS_STYLE: Record<
  string,
  { key: TranslationKey; cls: string }
> = {
  normal: { key: "diag.status.normal", cls: "bg-emerald-100 text-emerald-800" },
  attention: {
    key: "diag.status.attention",
    cls: "bg-amber-100 text-amber-800",
  },
  action_needed: {
    key: "diag.status.action_needed",
    cls: "bg-rose-100 text-rose-800",
  },
};

export const DiagnosticPanel: React.FC<Props> = ({
  inspectionId,
  security,
  onOpenSshKeyWizard,
}) => {
  const { t } = useI18n();
  const [runningId, setRunningId] = useState<string | null>(null);
  const [result, setResult] = useState<DiagnosticResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [execKey, setExecKey] = useState<string | null>(null);
  const [execRes, setExecRes] = useState<Record<string, ExecuteCommandResult>>(
    {}
  );

  useEffect(() => {
    setResult(null);
    setError(null);
    setShowRaw(false);
    setConfirmKey(null);
    setExecRes({});
  }, [inspectionId]);

  const handleRunScenario = async (scenarioId: string) => {
    setRunningId(scenarioId);
    setError(null);
    setResult(null);
    setShowRaw(false);
    try {
      const res = await api.runDiagnosticScenario(inspectionId, scenarioId);
      setResult(res);
    } catch (err) {
      setError(String(err));
    } finally {
      setRunningId(null);
    }
  };

  const handleCopy = async (key: string, cmd: string) => {
    await navigator.clipboard.writeText(cmd);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleExecStep = async (key: string, cmd: string) => {
    setExecKey(key);
    try {
      const res = await api.executeSuggestedCommand(inspectionId, cmd, false);
      setExecRes((p) => ({ ...p, [key]: res }));
      setConfirmKey(null);
    } catch (err) {
      setExecRes((p) => ({
        ...p,
        [key]: {
          blocked: false,
          guard: { blocked: false, risk_level: "safe", reasons: [] },
          exit_code: -1,
          output_excerpt: String(err),
          log_id: 0,
        },
      }));
    } finally {
      setExecKey(null);
    }
  };

  const score = security?.security_score ?? null;
  const scoreColor =
    score == null
      ? "text-slate-600"
      : score >= 80
      ? "text-emerald-600"
      : score >= 55
      ? "text-amber-600"
      : "text-rose-600";

  const detectedPanels = (security?.control_panels ?? []).map((id) =>
    translatePanelName(id, t)
  );
  const hasControlPanel = detectedPanels.length > 0;
  const fwBackendLabel =
    security?.firewall_backend &&
    security.firewall_backend !== "none" &&
    security.firewall_backend !== "unknown"
      ? ` (${security.firewall_backend})`
      : "";

  const firewallDisplay = !security
    ? "-"
    : security.firewall_status === "active"
    ? t("diag.fwActive", { backend: fwBackendLabel })
    : security.firewall_status === "unknown"
    ? t("diag.fwNeedAdmin")
    : hasControlPanel
    ? t("diag.fwCheckPanel")
    : security.firewall_status === "inactive"
    ? t("diag.fwInactive", { backend: fwBackendLabel })
    : t("diag.fwNotInstalled");

  const scenarioTitle = (scenarioId: string, fallback: string) => {
    const found = SCENARIOS.find((s) => s.id === scenarioId);
    return found ? t(found.titleKey) : fallback;
  };

  return (
    <div className="space-y-4">
      {/* Security Baseline Card */}
      {security && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              {security.security_score >= 80 ? (
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-amber-600" />
              )}
              {t("diag.securityTitle")}
            </div>
            <div className={`text-sm font-bold ${scoreColor}`}>
              {t("diag.securityScore", { score: security.security_score })}
            </div>
          </div>

          {/* Dedicated Control Panel Firewall Lockout Alert */}
          {hasControlPanel && (
            <div className="mt-3 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-3 text-xs text-orange-950">
              <div className="flex items-center gap-1.5 font-semibold text-orange-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-orange-600" />
                {t("diag.panelAlertTitle", {
                  panels: detectedPanels.join(" / "),
                })}
              </div>
              <p className="mt-1 leading-relaxed text-orange-900/90">
                {t("diag.panelAlertLead")}
                <strong>{t("diag.panelAlertStrong")}</strong>
                {t("diag.panelAlertTail")}
              </p>
            </div>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-400">
                {t("diag.metricFirewall")}
              </div>
              <div
                className={`mt-0.5 font-medium ${
                  security.firewall_status === "active"
                    ? "text-emerald-700"
                    : hasControlPanel || security.firewall_status === "unknown"
                    ? "text-slate-700"
                    : "text-amber-700"
                }`}
              >
                {firewallDisplay}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-400">
                {t("diag.metricFail2ban")}
              </div>
              <div
                className={`mt-0.5 font-medium ${
                  security.fail2ban_status === "active"
                    ? "text-emerald-700"
                    : "text-amber-700"
                }`}
              >
                {security.fail2ban_status === "active"
                  ? t("diag.fail2banActive")
                  : t("diag.fail2banInactive")}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-400">
                {t("diag.metricSshPw")}
              </div>
              <div
                className={`mt-0.5 font-medium ${
                  security.ssh_password_auth === "no"
                    ? "text-emerald-700"
                    : "text-slate-700"
                }`}
              >
                {security.ssh_password_auth === "no"
                  ? t("diag.sshPwDisabled")
                  : security.ssh_password_auth === "yes"
                  ? t("diag.sshPwEnabled")
                  : t("common.unknown")}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-2.5">
              <div className="text-[11px] text-slate-400">
                {t("diag.metricPorts")}
              </div>
              <div className="mt-0.5 truncate font-mono text-[11px] font-medium text-slate-800">
                {security.exposed_ports.length > 0
                  ? security.exposed_ports.join(", ")
                  : t("diag.portsNone")}
              </div>
            </div>
          </div>

          {security.security_warnings.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 rounded-xl bg-amber-50/80 px-5 py-2.5 text-xs text-amber-900">
              {security.security_warnings.map((w) => (
                <li key={w}>{translateWarning(w, t)}</li>
              ))}
            </ul>
          )}

          {security.ssh_password_auth !== "no" && onOpenSshKeyWizard && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
              <div className="text-xs text-emerald-900">
                <span className="font-semibold">{t("diag.keyCtaTitle")}</span>
                {t("diag.keyCtaDesc")}
              </div>
              <button
                type="button"
                onClick={onOpenSshKeyWizard}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
              >
                <KeyRound className="h-3.5 w-3.5" />
                {t("diag.keyCtaBtn")}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 4 One-Click Diagnostic Scenarios */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Wrench className="h-4 w-4 text-blue-600" />
            {t("diag.scenariosTitle")}
          </h4>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {SCENARIOS.map((sc) => {
            const Icon = sc.icon;
            const busy = runningId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                disabled={runningId !== null}
                onClick={() => handleRunScenario(sc.id)}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/60 disabled:opacity-60"
              >
                <div className="mt-0.5 rounded-lg bg-white p-1.5 text-blue-600 shadow-sm">
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    {t(sc.titleKey)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {busy ? t("diag.scenarioRunning") : t(sc.descKey)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {result && (
          <div className="mt-3 space-y-3 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <span className="font-semibold text-slate-900">
                  {scenarioTitle(result.scenario, result.title)}
                </span>
                {result.analysis && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      (
                        STATUS_STYLE[result.analysis.status] ??
                        STATUS_STYLE.attention
                      ).cls
                    }`}
                  >
                    {t(
                      (
                        STATUS_STYLE[result.analysis.status] ??
                        STATUS_STYLE.attention
                      ).key
                    )}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowRaw((v) => !v)}
                className="text-[11px] text-slate-500 underline hover:text-slate-700"
              >
                {showRaw ? t("diag.hideRaw") : t("diag.showRaw")}
              </button>
            </div>

            {result.analysis ? (
              <>
                <p className="leading-relaxed text-slate-800">
                  {result.analysis.conclusion}
                </p>
                {result.analysis.findings.length > 0 && (
                  <ul className="list-disc space-y-1 pl-4 text-slate-700">
                    {result.analysis.findings.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
                {result.analysis.next_steps.length > 0 && (
                  <div className="space-y-2 border-t border-blue-200/70 pt-2.5">
                    <div className="text-[11px] font-semibold text-slate-700">
                      {t("diag.suggestedSteps")}
                    </div>
                    {result.analysis.next_steps.map((ns, i) => {
                      const k = `diag-${i}`;
                      const r = execRes[k];
                      return (
                        <div
                          key={i}
                          className="rounded-lg border border-slate-200 bg-white p-2.5"
                        >
                          <div className="font-semibold text-slate-900">
                            {i + 1}. {ns.title}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600">
                            {ns.explanation}
                          </p>
                          {ns.command && ns.command.trim() && (
                            <>
                              <pre className="mt-2 overflow-x-auto rounded bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-100">
                                {ns.command}
                              </pre>
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(k, ns.command)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
                                >
                                  {copiedKey === k ? (
                                    <>
                                      <Check className="h-3 w-3 text-emerald-600" />
                                      {t("common.copied")}
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      {t("common.copy")}
                                    </>
                                  )}
                                </button>
                                {confirmKey === k ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={execKey === k}
                                      onClick={() =>
                                        handleExecStep(k, ns.command)
                                      }
                                      className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                                    >
                                      {execKey === k ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : (
                                        <Play className="h-3 w-3" />
                                      )}
                                      {t("diag.confirmExec")}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmKey(null)}
                                      className="px-2 py-1 text-[11px] text-slate-500"
                                    >
                                      {t("common.cancel")}
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmKey(k)}
                                    className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800"
                                  >
                                    <Play className="h-3 w-3" />
                                    {t("diag.execSuggestion")}
                                  </button>
                                )}
                              </div>
                              {r && (
                                <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-2 font-mono text-[11px] text-slate-700">
                                  {r.blocked
                                    ? t("diag.blockedOutput", {
                                        output: r.output_excerpt,
                                      })
                                    : `${t("diag.exitCodeOutput", {
                                        code: r.exit_code ?? "-",
                                      })}\n${r.output_excerpt}`}
                                </pre>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                {t("diag.aiFallback", {
                  reason: result.analysis_error ?? t("diag.aiFallbackDefault"),
                })}
              </div>
            )}

            {showRaw && (
              <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-slate-100">
                {result.output_excerpt || t("common.noOutput")}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
