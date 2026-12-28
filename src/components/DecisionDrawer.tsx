import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  Loader2,
  Lock,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
  Unlock,
  X,
} from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { api } from "../api";
import {
  translateGuardReasons,
  translateRiskFlag,
  useI18n,
  type TranslationKey,
} from "../i18n";
import { DiagnosticPanel } from "./DiagnosticPanel";
import { ManualCommandPanel } from "./ManualCommandPanel";
import type {
  CommandFollowupResponse,
  CommandStreamChunk,
  ExecuteCommandResult,
  GuardEvaluation,
  InspectionView,
} from "../types";

interface Props {
  inspection: InspectionView | null;
  onClose: () => void;
  onUpdated: (updated: InspectionView) => void;
  onOpenSshKeyWizard?: (serverId: number, passwordAuthStatus?: string) => void;
}

const DECISION_META: Record<
  string,
  {
    titleKey: TranslationKey;
    badgeKey: TranslationKey;
    cardClass: string;
    badgeClass: string;
  }
> = {
  upgrade_now: {
    titleKey: "decisionTitle.upgrade_now",
    badgeKey: "decisionBadge.upgrade_now",
    cardClass: "border-emerald-200 bg-emerald-50",
    badgeClass: "bg-emerald-600 text-white",
  },
  security_only: {
    titleKey: "decisionTitle.security_only",
    badgeKey: "decisionBadge.security_only",
    cardClass: "border-blue-200 bg-blue-50",
    badgeClass: "bg-blue-600 text-white",
  },
  snapshot_first: {
    titleKey: "decisionTitle.snapshot_first",
    badgeKey: "decisionBadge.snapshot_first",
    cardClass: "border-amber-200 bg-amber-50",
    badgeClass: "bg-amber-600 text-white",
  },
  hold: {
    titleKey: "decisionTitle.hold",
    badgeKey: "decisionBadge.hold",
    cardClass: "border-rose-200 bg-rose-50",
    badgeClass: "bg-rose-600 text-white",
  },
};

const RISK_LABEL: Record<string, { key: TranslationKey; cls: string }> = {
  low: { key: "risk.low", cls: "bg-emerald-100 text-emerald-800" },
  medium: { key: "risk.medium", cls: "bg-amber-100 text-amber-800" },
  high: { key: "risk.high", cls: "bg-rose-100 text-rose-800" },
};

const FOLLOWUP_STATUS_META: Record<
  string,
  { key: TranslationKey; badgeCls: string; boxCls: string }
> = {
  normal: {
    key: "followup.status.normal",
    badgeCls: "bg-emerald-100 text-emerald-800",
    boxCls: "border-emerald-200 bg-emerald-50/70",
  },
  attention: {
    key: "followup.status.attention",
    badgeCls: "bg-amber-100 text-amber-800",
    boxCls: "border-amber-200 bg-amber-50/70",
  },
  action_needed: {
    key: "followup.status.action_needed",
    badgeCls: "bg-rose-100 text-rose-800",
    boxCls: "border-rose-200 bg-rose-50/70",
  },
};

export const DecisionDrawer: React.FC<Props> = ({
  inspection,
  onClose,
  onUpdated,
  onOpenSshKeyWizard,
}) => {
  const { t, locale } = useI18n();
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [showPayload, setShowPayload] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [guards, setGuards] = useState<Record<number, GuardEvaluation>>({});
  const [unlockedIdx, setUnlockedIdx] = useState<Record<number, boolean>>({});
  const [confirmingIdx, setConfirmingIdx] = useState<number | null>(null);
  const [runningIdx, setRunningIdx] = useState<number | null>(null);
  const [liveOutputs, setLiveOutputs] = useState<Record<string, string>>({});
  const [execResults, setExecResults] = useState<
    Record<number, ExecuteCommandResult>
  >({});

  // Post-execution AI follow-up states
  const [followupLoading, setFollowupLoading] = useState<
    Record<number, boolean>
  >({});
  const [followupError, setFollowupError] = useState<Record<number, string>>(
    {}
  );
  const [followupData, setFollowupData] = useState<
    Record<number, CommandFollowupResponse>
  >({});
  const [showSanitizedOut, setShowSanitizedOut] = useState<
    Record<number, boolean>
  >({});
  const [followupConfirmKey, setFollowupConfirmKey] = useState<string | null>(
    null
  );
  const [followupRunningKey, setFollowupRunningKey] = useState<string | null>(
    null
  );
  const [followupExecRes, setFollowupExecRes] = useState<
    Record<string, ExecuteCommandResult>
  >({});

  useEffect(() => {
    const isTauri =
      typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    if (!isTauri) return;
    let disposed = false;
    let unlistenFn: (() => void) | undefined;
    listen<CommandStreamChunk>("command-output-chunk", (ev) => {
      const { stream_id, chunk } = ev.payload;
      if (!stream_id || !chunk) return;
      setLiveOutputs((prev) => {
        const merged = (prev[stream_id] ?? "") + chunk;
        return {
          ...prev,
          [stream_id]: merged.length > 4000 ? merged.slice(-4000) : merged,
        };
      });
    })
      .then((fn) => {
        if (disposed) {
          fn();
        } else {
          unlistenFn = fn;
        }
      })
      .catch(() => {});
    return () => {
      disposed = true;
      unlistenFn?.();
    };
  }, []);

  useEffect(() => {
    setAnalyzeError(null);
    setUnlockedIdx({});
    setConfirmingIdx(null);
    setLiveOutputs({});
    setExecResults({});
    setFollowupLoading({});
    setFollowupError({});
    setFollowupData({});
    setShowSanitizedOut({});
    setFollowupConfirmKey(null);
    setFollowupRunningKey(null);
    setFollowupExecRes({});

    if (!inspection?.llm_decision?.commands) {
      setGuards({});
      return;
    }
    let cancelled = false;
    Promise.all(
      inspection.llm_decision.commands.map(async (cmd, idx) => {
        const g = await api.evaluateCommandRisk(cmd.command);
        return [idx, g] as const;
      })
    )
      .then((entries) => {
        if (!cancelled) {
          setGuards(Object.fromEntries(entries));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setGuards({});
        }
      });
    return () => {
      cancelled = true;
    };
  }, [inspection?.id, inspection?.llm_decision]);

  if (!inspection) return null;

  const decision = inspection.llm_decision;
  const decMeta = decision
    ? DECISION_META[decision.decision] ?? DECISION_META.snapshot_first
    : null;
  const riskMeta = decision
    ? RISK_LABEL[decision.risk_level] ?? RISK_LABEL.medium
    : null;

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setAnalyzeError(null);
    try {
      const updated = await api.analyzeInspection(inspection.id);
      onUpdated(updated);
    } catch (err) {
      setAnalyzeError(String(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCopy = async (key: string, cmd: string) => {
    await navigator.clipboard.writeText(cmd);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleExecute = async (idx: number, cmd: string) => {
    const streamId = `drawer-${inspection.id}-${idx}`;
    setRunningIdx(idx);
    setLiveOutputs((p) => ({ ...p, [streamId]: "" }));
    try {
      const res = await api.executeSuggestedCommand(
        inspection.id,
        cmd,
        Boolean(unlockedIdx[idx]),
        streamId
      );
      setExecResults((prev) => ({ ...prev, [idx]: res }));
      setConfirmingIdx(null);
      setFollowupData((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
      setFollowupError((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
    } catch (err) {
      setExecResults((prev) => ({
        ...prev,
        [idx]: {
          blocked: false,
          guard: guards[idx] ?? {
            blocked: false,
            risk_level: "safe",
            reasons: [],
          },
          exit_code: -1,
          output_excerpt: String(err),
          log_id: 0,
        },
      }));
    } finally {
      setRunningIdx(null);
    }
  };

  const handleAnalyzeOutput = async (
    idx: number,
    cmd: string,
    res: ExecuteCommandResult
  ) => {
    setFollowupLoading((p) => ({ ...p, [idx]: true }));
    setFollowupError((p) => {
      const next = { ...p };
      delete next[idx];
      return next;
    });
    try {
      const resp = await api.analyzeCommandOutput(
        inspection.id,
        cmd,
        res.exit_code,
        res.output_excerpt
      );
      setFollowupData((p) => ({ ...p, [idx]: resp }));
    } catch (err) {
      setFollowupError((p) => ({ ...p, [idx]: String(err) }));
    } finally {
      setFollowupLoading((p) => ({ ...p, [idx]: false }));
    }
  };

  const handleExecuteFollowup = async (key: string, cmd: string) => {
    setFollowupRunningKey(key);
    try {
      const res = await api.executeSuggestedCommand(inspection.id, cmd, false);
      setFollowupExecRes((p) => ({ ...p, [key]: res }));
      setFollowupConfirmKey(null);
    } catch (err) {
      setFollowupExecRes((p) => ({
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
      setFollowupRunningKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40">
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">
                {inspection.server_label}
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                {t("drawer.anonId", { id: inspection.anon_id })}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {t("drawer.lastInspected", {
                time: new Date(inspection.created_at).toLocaleString(locale),
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Decision Hero Card or CTA */}
          {decision && decMeta && riskMeta ? (
            <div className={`rounded-2xl border p-5 ${decMeta.cardClass}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${decMeta.badgeClass}`}
                  >
                    {t(decMeta.badgeKey)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium ${riskMeta.cls}`}
                  >
                    {t(riskMeta.key)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={handleAnalyze}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-white disabled:opacity-60"
                >
                  {analyzing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                  )}
                  {t("drawer.regenerate")}
                </button>
              </div>
              <h3 className="mt-3 text-lg font-bold text-slate-900">
                {t(decMeta.titleKey)}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                {decision.summary}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/60 p-5 text-center">
              <Sparkles className="mx-auto h-7 w-7 text-blue-600" />
              <h3 className="mt-2 text-base font-semibold text-slate-900">
                {t("drawer.readyTitle")}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                {t("drawer.readyDesc")}
              </p>
              <button
                type="button"
                disabled={analyzing}
                onClick={handleAnalyze}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {analyzing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {analyzing ? t("drawer.analyzing") : t("drawer.generateBtn")}
              </button>
            </div>
          )}

          {analyzeError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {analyzeError}
            </div>
          )}

          {/* Local Risk Flags */}
          {inspection.sanitized_payload.local_risk_flags.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                {t("drawer.localRiskTitle")}
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-900/90">
                {inspection.sanitized_payload.local_risk_flags.map((flag) => (
                  <li key={flag}>{translateRiskFlag(flag, t)}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Pre-checks & Rollback */}
          {decision && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="text-xs font-semibold text-slate-700">
                  {t("drawer.preChecksTitle")}
                </div>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
                  {decision.pre_checks.length > 0 ? (
                    decision.pre_checks.map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{item}</span>
                      </li>
                    ))
                  ) : (
                    <li>{t("drawer.preChecksEmpty")}</li>
                  )}
                </ul>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="text-xs font-semibold text-slate-700">
                  {t("drawer.rollbackTitle")}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {decision.rollback_hint || t("drawer.rollbackDefault")}
                </p>
              </div>
            </div>
          )}

          {/* Suggested Commands */}
          {decision && decision.commands.length > 0 && (
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <Terminal className="h-4 w-4 text-slate-500" />
                  {t("drawer.stepsTitle")}
                </h4>
              </div>

              <div className="space-y-3">
                {decision.commands.map((step, idx) => {
                  const guard = guards[idx];
                  const guardReasons = translateGuardReasons(guard, t);
                  const isHighRisk = Boolean(guard?.blocked);
                  const isUnlocked = Boolean(unlockedIdx[idx]);
                  const res = execResults[idx];
                  const followup = followupData[idx];
                  const followupBusy = Boolean(followupLoading[idx]);
                  const fMeta = followup
                    ? FOLLOWUP_STATUS_META[followup.analysis.status] ??
                      FOLLOWUP_STATUS_META.attention
                    : null;

                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl border p-4 ${
                        isHighRisk
                          ? "border-rose-200 bg-rose-50/40"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
                              {idx + 1}
                            </span>
                            <span className="text-sm font-semibold text-slate-900">
                              {step.title}
                            </span>
                            {isHighRisk && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                                <ShieldAlert className="h-3 w-3" />
                                {t("drawer.badgeHighRisk")}
                              </span>
                            )}
                            {guard?.risk_level === "caution" && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                {t("drawer.badgeCaution")}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            {step.explanation}
                          </p>
                        </div>
                      </div>

                      <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-slate-100">
                        {step.command}
                      </pre>

                      {guardReasons.length > 0 && (
                        <div className="mt-2.5 rounded-lg bg-rose-100/70 px-3 py-2 text-xs text-rose-800">
                          {guardReasons.join(" / ")}
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(`step-${idx}`, step.command)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          {copiedKey === `step-${idx}` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              {t("common.copied")}
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              {t("common.copyCommand")}
                            </>
                          )}
                        </button>

                        {isHighRisk && !isUnlocked ? (
                          <button
                            type="button"
                            onClick={() =>
                              setUnlockedIdx((p) => ({ ...p, [idx]: true }))
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            {t("drawer.unlockBtn")}
                          </button>
                        ) : confirmingIdx === idx ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={runningIdx === idx}
                              onClick={() => handleExecute(idx, step.command)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              {runningIdx === idx ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                              {runningIdx === idx
                                ? t("manual.running")
                                : t("manual.confirmRun")}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmingIdx(null)}
                              className="rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100"
                            >
                              {t("common.cancel")}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmingIdx(idx)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                          >
                            {isHighRisk && isUnlocked ? (
                              <Unlock className="h-3.5 w-3.5 text-amber-300" />
                            ) : (
                              <Play className="h-3.5 w-3.5" />
                            )}
                            {t("drawer.execStep")}
                          </button>
                        )}
                      </div>

                      {runningIdx === idx && (
                        <div className="mt-3 rounded-xl border border-blue-200 bg-slate-900 p-3 text-xs text-slate-100">
                          <div className="mb-1.5 flex items-center gap-2 text-[11px] text-blue-300">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>{t("drawer.streamingNotice")}</span>
                          </div>
                          <pre className="max-h-44 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-emerald-300">
                            {liveOutputs[`drawer-${inspection.id}-${idx}`] ||
                              t("manual.waitingOutput")}
                          </pre>
                        </div>
                      )}

                      {res && runningIdx !== idx && (
                        <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                            <span
                              className={
                                res.blocked
                                  ? "text-rose-700"
                                  : res.exit_code === 0
                                  ? "text-emerald-700"
                                  : "text-amber-700"
                              }
                            >
                              {res.blocked
                                ? t("drawer.blockedByGuard")
                                : t("manual.doneExitCode", {
                                    code: res.exit_code ?? "-",
                                  })}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {res.force_unlocked
                                ? t("manual.auditForceUnlocked")
                                : t("manual.auditRecorded")}
                            </span>
                          </div>
                          {res.output_excerpt && (
                            <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-2.5 font-mono text-[11px] text-slate-700">
                              {res.output_excerpt}
                            </pre>
                          )}

                          {/* AI Post-Execution Interpretation CTA */}
                          {!res.blocked && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5">
                              <span className="text-[11px] text-slate-500">
                                {t("drawer.aiOutputHint")}
                              </span>
                              <button
                                type="button"
                                disabled={followupBusy}
                                onClick={() =>
                                  handleAnalyzeOutput(idx, step.command, res)
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                              >
                                {followupBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Sparkles className="h-3.5 w-3.5" />
                                )}
                                {followupBusy
                                  ? t("manual.aiAnalyzing")
                                  : followup
                                  ? t("manual.aiReanalyze")
                                  : t("manual.aiAnalyze")}
                              </button>
                            </div>
                          )}

                          {followupError[idx] && (
                            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                              {followupError[idx]}
                            </div>
                          )}

                          {/* AI Follow-up Analysis Card */}
                          {followup && fMeta && (
                            <div
                              className={`space-y-3 rounded-xl border p-3.5 ${fMeta.boxCls}`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <Sparkles className="h-4 w-4 text-blue-600" />
                                  <span className="font-semibold text-slate-900">
                                    {t("manual.aiCardTitle")}
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${fMeta.badgeCls}`}
                                  >
                                    {t(fMeta.key)}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShowSanitizedOut((p) => ({
                                      ...p,
                                      [idx]: !p[idx],
                                    }))
                                  }
                                  className="text-[11px] text-slate-500 underline hover:text-slate-700"
                                >
                                  {showSanitizedOut[idx]
                                    ? t("manual.hideSanitized")
                                    : t("manual.showSanitized")}
                                </button>
                              </div>

                              <p className="text-xs leading-relaxed text-slate-800">
                                {followup.analysis.conclusion}
                              </p>

                              {followup.analysis.findings.length > 0 && (
                                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                                  {followup.analysis.findings.map((f, fi) => (
                                    <li key={fi}>{f}</li>
                                  ))}
                                </ul>
                              )}

                              {showSanitizedOut[idx] && (
                                <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-300">
                                  {followup.sanitized_output ||
                                    t("common.noOutput")}
                                </pre>
                              )}

                              {followup.analysis.next_steps.length > 0 && (
                                <div className="space-y-2 border-t border-slate-200/70 pt-2.5">
                                  <div className="text-[11px] font-semibold text-slate-700">
                                    {t("manual.nextSteps")}
                                  </div>
                                  {followup.analysis.next_steps.map(
                                    (ns, nsi) => {
                                      const fKey = `fu-${idx}-${nsi}`;
                                      const fRes = followupExecRes[fKey];
                                      return (
                                        <div
                                          key={nsi}
                                          className="rounded-lg border border-slate-200 bg-white p-3"
                                        >
                                          <div className="font-semibold text-slate-900">
                                            {nsi + 1}. {ns.title}
                                          </div>
                                          <p className="mt-0.5 text-[11px] text-slate-600">
                                            {ns.explanation}
                                          </p>
                                          {ns.command && ns.command.trim() && (
                                            <>
                                              <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-900 px-3 py-2 font-mono text-[11px] text-slate-100">
                                                {ns.command}
                                              </pre>
                                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleCopy(fKey, ns.command)
                                                  }
                                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                                                >
                                                  {copiedKey === fKey ? (
                                                    <>
                                                      <Check className="h-3 w-3 text-emerald-600" />
                                                      {t("common.copied")}
                                                    </>
                                                  ) : (
                                                    <>
                                                      <Copy className="h-3 w-3" />
                                                      {t("common.copyCommand")}
                                                    </>
                                                  )}
                                                </button>
                                                {followupConfirmKey === fKey ? (
                                                  <>
                                                    <button
                                                      type="button"
                                                      disabled={
                                                        followupRunningKey ===
                                                        fKey
                                                      }
                                                      onClick={() =>
                                                        handleExecuteFollowup(
                                                          fKey,
                                                          ns.command
                                                        )
                                                      }
                                                      className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                                                    >
                                                      {followupRunningKey ===
                                                      fKey ? (
                                                        <Loader2 className="h-3 w-3 animate-spin" />
                                                      ) : (
                                                        <Play className="h-3 w-3" />
                                                      )}
                                                      {t("diag.confirmExec")}
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        setFollowupConfirmKey(
                                                          null
                                                        )
                                                      }
                                                      className="px-2 py-1 text-[11px] text-slate-500 hover:text-slate-700"
                                                    >
                                                      {t("common.cancel")}
                                                    </button>
                                                  </>
                                                ) : (
                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setFollowupConfirmKey(
                                                        fKey
                                                      )
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800"
                                                  >
                                                    <Play className="h-3 w-3" />
                                                    {t("diag.execSuggestion")}
                                                  </button>
                                                )}
                                              </div>
                                              {fRes && (
                                                <div className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px]">
                                                  <div
                                                    className={
                                                      fRes.blocked
                                                        ? "font-medium text-rose-700"
                                                        : fRes.exit_code === 0
                                                        ? "font-medium text-emerald-700"
                                                        : "font-medium text-amber-700"
                                                    }
                                                  >
                                                    {fRes.blocked
                                                      ? t(
                                                          "manual.blockedByGuard"
                                                        )
                                                      : t(
                                                          "manual.doneExitCode",
                                                          {
                                                            code:
                                                              fRes.exit_code ??
                                                              "-",
                                                          }
                                                        )}
                                                  </div>
                                                  {fRes.output_excerpt && (
                                                    <pre className="mt-1 max-h-32 overflow-auto whitespace-pre-wrap rounded bg-white p-2 font-mono text-[11px] text-slate-700">
                                                      {fRes.output_excerpt}
                                                    </pre>
                                                  )}
                                                </div>
                                              )}
                                            </>
                                          )}
                                        </div>
                                      );
                                    }
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Security Baseline Audit & 4 One-Click Diagnostic Scenarios */}
          <DiagnosticPanel
            inspectionId={inspection.id}
            security={inspection.sanitized_payload.security_baseline}
            onOpenSshKeyWizard={
              onOpenSshKeyWizard
                ? () =>
                    onOpenSshKeyWizard(
                      inspection.server_id,
                      inspection.sanitized_payload.security_baseline
                        ?.ssh_password_auth
                    )
                : undefined
            }
          />

          {/* Manual Direct Command Input Panel */}
          <ManualCommandPanel inspectionId={inspection.id} />

          {/* Collapsible Sanitized Payload Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <button
              type="button"
              onClick={() => setShowPayload((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-700"
            >
              <span className="flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-blue-600" />
                {t("drawer.previewPayload")}
              </span>
              {showPayload ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
            {showPayload && (
              <pre className="mt-3 max-h-64 overflow-auto rounded-xl bg-slate-900 p-3.5 font-mono text-[11px] text-emerald-300">
                {JSON.stringify(inspection.sanitized_payload, null, 2)}
              </pre>
            )}
          </div>

          {/* Collapsible System Metrics */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <button
              type="button"
              onClick={() => setShowMetrics((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-semibold text-slate-700"
            >
              <span>{t("drawer.metricsToggle")}</span>
              {showMetrics ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>
            {showMetrics && (
              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-400">{t("drawer.metricOs")}</div>
                  <div className="mt-0.5 font-medium text-slate-800">
                    {inspection.sanitized_payload.distro}{" "}
                    {inspection.sanitized_payload.distro_version}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-400">
                    {t("drawer.metricKernel")}
                  </div>
                  <div className="mt-0.5 font-mono text-slate-800">
                    {inspection.sanitized_payload.kernel}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-400">
                    {t("drawer.metricUpdates")}
                  </div>
                  <div className="mt-0.5 font-medium text-slate-800">
                    {t("drawer.metricUpdatesVal", {
                      total: inspection.sanitized_payload.upgradable_packages,
                    })}
                    <span className="text-rose-600">
                      {t("drawer.metricSecurityVal", {
                        security: inspection.sanitized_payload.security_updates,
                      })}
                    </span>
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-400">{t("drawer.metricDisk")}</div>
                  <div className="mt-0.5 font-medium text-slate-800">
                    {t("drawer.metricDiskVal", {
                      free: inspection.sanitized_payload.disk_root_free_gb,
                      used: inspection.sanitized_payload.disk_root_used_pct,
                    })}
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-400">
                    {t("drawer.metricMemory")}
                  </div>
                  <div className="mt-0.5 font-medium text-slate-800">
                    {inspection.sanitized_payload.mem_available_mb} MB /{" "}
                    {inspection.sanitized_payload.mem_total_mb} MB
                  </div>
                </div>
                <div className="rounded-lg bg-white p-2.5">
                  <div className="text-slate-400">
                    {t("drawer.metricServices")}
                  </div>
                  <div className="mt-0.5 font-medium text-slate-800">
                    {Object.keys(inspection.sanitized_payload.key_services)
                      .length > 0
                      ? Object.entries(
                          inspection.sanitized_payload.key_services
                        )
                          .map(([k, v]) => `${k}(${v})`)
                          .join(", ")
                      : t("drawer.metricServicesEmpty")}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
