import React, { useState } from "react";
import { AlertTriangle, Fingerprint, Loader2, ShieldAlert } from "lucide-react";
import { useI18n } from "../i18n";

interface Props {
  open: boolean;
  serverLabel: string;
  host: string;
  port: number;
  fingerprint: string;
  expectedFingerprint?: string | null;
  isChangedWarning: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export const FingerprintDialog: React.FC<Props> = ({
  open,
  serverLabel,
  host,
  port,
  fingerprint,
  expectedFingerprint,
  isChangedWarning,
  onCancel,
  onConfirm,
}) => {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);

  if (!open) return null;

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      await onConfirm();
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <div
            className={`rounded-xl p-2.5 ${
              isChangedWarning
                ? "bg-rose-100 text-rose-600"
                : "bg-blue-100 text-blue-600"
            }`}
          >
            {isChangedWarning ? (
              <ShieldAlert className="h-6 w-6" />
            ) : (
              <Fingerprint className="h-6 w-6" />
            )}
          </div>
          <div className="flex-1">
            <h3 className="text-base font-semibold text-slate-900">
              {isChangedWarning ? t("fp.titleChanged") : t("fp.titleFirst")}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {t("fp.targetServer")}
              <span className="font-medium text-slate-700">{serverLabel}</span>{" "}
              (<code className="font-mono">{host}:{port}</code>)
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
          {isChangedWarning && expectedFingerprint && (
            <div>
              <div className="font-medium text-slate-500">
                {t("fp.oldFingerprint")}
              </div>
              <code className="mt-1 block break-all rounded bg-white px-2.5 py-1.5 font-mono text-slate-700">
                {expectedFingerprint}
              </code>
            </div>
          )}
          <div>
            <div className="font-medium text-slate-500">
              {isChangedWarning
                ? t("fp.newFingerprint")
                : t("fp.serverFingerprint")}
            </div>
            <code className="mt-1 block break-all rounded bg-white px-2.5 py-1.5 font-mono text-slate-900">
              {fingerprint}
            </code>
          </div>
        </div>

        {isChangedWarning ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{t("fp.changedWarning")}</span>
          </div>
        ) : (
          <p className="mt-4 text-xs leading-relaxed text-slate-600">
            {t("fp.firstInfo")}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            disabled={confirming}
            onClick={handleConfirm}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-white disabled:opacity-60 ${
              isChangedWarning
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {confirming && <Loader2 className="h-4 w-4 animate-spin" />}
            {isChangedWarning ? t("fp.confirmChanged") : t("fp.confirmFirst")}
          </button>
        </div>
      </div>
    </div>
  );
};
