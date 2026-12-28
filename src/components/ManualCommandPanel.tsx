import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  Lock,
  Play,
  ShieldAlert,
  Sparkles,
  TerminalSquare,
  Unlock,
} from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { api } from "../api";
import { translateGuardReasons, useI18n, type TranslationKey } from "../i18n";
import type {
  CommandFollowupResponse,
  CommandStreamChunk,
  ExecuteCommandResult,
  GuardEvaluation,
} from "../types";

interface Props {
  inspectionId: number;
}

const QUICK_COMMANDS: Array<{ labelKey: TranslationKey; cmd: string }> = [
  { labelKey: "manual.quick.disk", cmd: "df -h" },
  { labelKey: "manual.quick.memory", cmd: "free -m" },
  { labelKey: "manual.quick.load", cmd: "uptime" },
  { labelKey: "manual.quick.docker", cmd: "docker ps" },
  { labelKey: "manual.quick.failed", cmd: "systemctl --failed" },
];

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

export const ManualCommandPanel: React.FC<Props> = ({ inspectionId }) => {
  const { t } = useI18n();
  const [command, setCommand] = useState("");
  const [guard, setGuard] = useState<GuardEvaluation | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const [liveOutput, setLiveOutput] = useState("");
  const [lastExecutedCmd, setLastExecutedCmd] = useState("");
  const [execResult, setExecResult] = useState<ExecuteCommandResult | null>(
    null
  );

  // Post-execution AI follow-up state
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeErr, setAnalyzeErr] = useState<string | null>(null);
  const [followup, setFollowup] = useState<CommandFollowupResponse | null>(
    null
  );
  const [showSanitized, setShowSanitized] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const streamKey = `manual-${inspectionId}`;

  useEffect(() => {
    const isTauri =
      typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    if (!isTauri) return;
    let disposed = false;
    let unlistenFn: (() => void) | undefined;
    listen<CommandStreamChunk>("command-output-chunk", (ev) => {
      if (ev.payload.stream_id !== streamKey || !ev.payload.chunk) return;
      setLiveOutput((prev) => {
        const merged = prev + ev.payload.chunk;
        return merged.length > 4000 ? merged.slice(-4000) : merged;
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
  }, [streamKey]);

  useEffect(() => {
    setUnlocked(false);
    setConfirming(false);
    const trimmed = command.trim();
    if (!trimmed) {
      setGuard(null);
      return;
    }
    const timer = setTimeout(() => {
      api
        .evaluateCommandRisk(trimmed)
        .then(setGuard)
        .catch(() => setGuard(null));
    }, 150);
    return () => clearTimeout(timer);
  }, [command]);

  useEffect(() => {
    setExecResult(null);
    setLiveOutput("");
    setFollowup(null);
    setAnalyzeErr(null);
    setShowSanitized(false);
  }, [inspectionId]);

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleRun = async () => {
    const trimmed = command.trim();
    if (!trimmed) return;
    setRunning(true);
    setLiveOutput("");
    setAnalyzeErr(null);
    setFollowup(null);
    setShowSanitized(false);
    try {
      const res = await api.executeSuggestedCommand(
        inspectionId,
        trimmed,
        unlocked,
        streamKey
      );
      setLastExecutedCmd(trimmed);
      setExecResult(res);
      setConfirming(false);
    } catch (err) {
      setLastExecutedCmd(trimmed);
      setExecResult({
        blocked: false,
        guard: guard ?? { blocked: false, risk_level: "safe", reasons: [] },
        exit_code: -1,
        output_excerpt: String(err),
        log_id: 0,
      });
    } finally {
      setRunning(false);
    }
  };

  const handleAnalyze = async () => {
    if (!execResult) return;
    setAnalyzing(true);
    setAnalyzeErr(null);
    try {
      const resp = await api.analyzeCommandOutput(
        inspectionId,
        lastExecutedCmd,
        execResult.exit_code,
        execResult.output_excerpt
      );
      setFollowup(resp);
    } catch (err) {
      setAnalyzeErr(String(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const isHighRisk = Boolean(guard?.blocked);
  const guardReasons = translateGuardReasons(guard, t);
  const fMeta = followup
    ? FOLLOWUP_STATUS_META[followup.analysis.status] ??
      FOLLOWUP_STATUS_META.attention
    : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          <TerminalSquare className="h-4 w-4 text-blue-600" />
          {t("manual.title")}
        </h4>
        <span className="text-[11px] text-slate-400">
          {t("manual.subtitle")}
        </span>
      </div>

      {/* Quick read-only presets */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] text-slate-400">
          {t("manual.quickLabel")}
        </span>
        {QUICK_COMMANDS.map((q) => (
          <button
            key={q.cmd}
            type="button"
            onClick={() => setCommand(q.cmd)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
          >
            {t(q.labelKey)}
          </button>
        ))}
      </div>

      <textarea
        rows={2}
        value={command}
        onChange={(e) => setCommand(e.target.value)}
        placeholder={t("manual.placeholder")}
        className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-slate-100 placeholder-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
      />

      {guardReasons.length > 0 && (
        <div
          className={`mt-2 flex items-start gap-2 rounded-lg px-3 py-2 text-xs ${
            isHighRisk
              ? "bg-rose-50 text-rose-800"
              : "bg-amber-50 text-amber-800"
          }`}
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{guardReasons.join(" / ")}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {isHighRisk && !unlocked ? (
          <button
            type="button"
            disabled={!command.trim()}
            onClick={() => setUnlocked(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            <Lock className="h-3.5 w-3.5" />
            {t("manual.unlockHighRisk")}
          </button>
        ) : confirming ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={running || !command.trim()}
              onClick={handleRun}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {running ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {running ? t("manual.running") : t("manual.confirmRun")}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-lg px-2.5 py-1.5 text-xs text-slate-500 hover:bg-slate-100"
            >
              {t("common.cancel")}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!command.trim()}
            onClick={() => setConfirming(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
          >
            {isHighRisk && unlocked ? (
              <Unlock className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {t("manual.run")}
          </button>
        )}

        {command.trim() && (
          <button
            type="button"
            onClick={() => {
              setCommand("");
              setConfirming(false);
            }}
            className="rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            {t("common.clear")}
          </button>
        )}
      </div>

      {running && (
        <div className="mt-3 rounded-xl border border-blue-200 bg-slate-900 p-3 text-xs text-slate-100">
          <div className="mb-1.5 flex items-center gap-2 text-[11px] text-blue-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{t("manual.streaming")}</span>
          </div>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-emerald-300">
            {liveOutput || t("manual.waitingOutput")}
          </pre>
        </div>
      )}

      {execResult && !running && (
        <div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
            <span
              className={
                execResult.blocked
                  ? "text-rose-700"
                  : execResult.exit_code === 0
                  ? "text-emerald-700"
                  : "text-amber-700"
              }
            >
              {execResult.blocked
                ? t("manual.blockedByGuard")
                : t("manual.doneExitCode", {
                    code: execResult.exit_code ?? "-",
                  })}
            </span>
            <span className="text-[11px] text-slate-400">
              {execResult.force_unlocked
                ? t("manual.auditForceUnlocked")
                : t("manual.auditRecorded")}
            </span>
          </div>

          {execResult.output_excerpt && (
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-2.5 font-mono text-[11px] text-slate-700">
              {execResult.output_excerpt}
            </pre>
          )}

          {!execResult.blocked && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5">
              <span className="text-[11px] text-slate-500">
                {t("manual.aiHint")}
              </span>
              <button
                type="button"
                disabled={analyzing}
                onClick={handleAnalyze}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {analyzing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {analyzing
                  ? t("manual.aiAnalyzing")
                  : followup
                  ? t("manual.aiReanalyze")
                  : t("manual.aiAnalyze")}
              </button>
            </div>
          )}

          {analyzeErr && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {analyzeErr}
            </div>
          )}

          {followup && fMeta && (
            <div
              className={`space-y-2.5 rounded-xl border p-3.5 ${fMeta.boxCls}`}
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
                  onClick={() => setShowSanitized((v) => !v)}
                  className="text-[11px] text-slate-500 underline hover:text-slate-700"
                >
                  {showSanitized
                    ? t("manual.hideSanitized")
                    : t("manual.showSanitized")}
                </button>
              </div>

              <p className="text-xs leading-relaxed text-slate-800">
                {followup.analysis.conclusion}
              </p>

              {followup.analysis.findings.length > 0 && (
                <ul className="list-disc space-y-1 pl-4 text-xs text-slate-700">
                  {followup.analysis.findings.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              )}

              {showSanitized && (
                <pre className="max-h-36 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-300">
                  {followup.sanitized_output || t("common.noOutput")}
                </pre>
              )}

              {followup.analysis.next_steps.length > 0 && (
                <div className="space-y-2 border-t border-slate-200/70 pt-2.5">
                  <div className="text-[11px] font-semibold text-slate-700">
                    {t("manual.nextSteps")}
                  </div>
                  {followup.analysis.next_steps.map((ns, nsi) => (
                    <div
                      key={nsi}
                      className="rounded-lg border border-slate-200 bg-white p-2.5"
                    >
                      <div className="font-semibold text-slate-900">
                        {nsi + 1}. {ns.title}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">
                        {ns.explanation}
                      </p>
                      {ns.command && ns.command.trim() && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <code className="flex-1 overflow-x-auto rounded bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-100">
                            {ns.command}
                          </code>
                          <button
                            type="button"
                            onClick={() => handleCopy(`m-${nsi}`, ns.command)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
                          >
                            {copiedKey === `m-${nsi}` ? (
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
                          <button
                            type="button"
                            onClick={() => setCommand(ns.command)}
                            className="rounded-md bg-blue-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-blue-700"
                          >
                            {t("manual.fillAbove")}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
