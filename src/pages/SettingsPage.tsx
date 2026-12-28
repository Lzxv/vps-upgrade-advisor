import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  PlugZap,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api } from "../api";
import { LOCALE_OPTIONS, useI18n, type TranslationKey } from "../i18n";
import type { StorageStatus } from "../types";

interface Props {
  storageStatus: StorageStatus | null;
  onStorageStatusChange?: (status: StorageStatus) => void;
}

const LLM_PRESETS: Array<{
  id: string;
  nameKey?: TranslationKey;
  staticName?: string;
  recommended?: boolean;
  baseUrl: string;
  model: string;
}> = [
  {
    id: "deepseek",
    staticName: "DeepSeek",
    recommended: true,
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
  },
  {
    id: "siliconflow",
    nameKey: "settings.presetSiliconFlow",
    baseUrl: "https://api.siliconflow.cn/v1",
    model: "deepseek-ai/DeepSeek-V3",
  },
  {
    id: "dashscope",
    nameKey: "settings.presetDashScope",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: "qwen-plus",
  },
  {
    id: "openai",
    staticName: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    id: "openrouter",
    staticName: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
  },
  {
    id: "ollama",
    nameKey: "settings.presetLocalOllama",
    baseUrl: "http://localhost:11434/v1",
    model: "qwen2.5:7b",
  },
];

export const SettingsPage: React.FC<Props> = ({
  storageStatus,
  onStorageStatusChange,
}) => {
  const { locale, setLocale, t } = useI18n();
  const [baseUrl, setBaseUrl] = useState("https://api.openai.com/v1");
  const [model, setModel] = useState("gpt-4o-mini");
  const [apiKey, setApiKey] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Master password rotation state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showMasterPw, setShowMasterPw] = useState(false);
  const [changingPw, setChangingPw] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    api
      .getLlmSettings()
      .then((s) => {
        setBaseUrl(s.base_url);
        setModel(s.model);
        setHasKey(s.has_api_key);
      })
      .catch((err) => {
        setFeedback({
          type: "error",
          text: t("settings.loadFailed", { error: String(err) }),
        });
      });
  }, []);

  const isLocalEndpoint =
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/|$)/i.test(
      baseUrl.trim()
    );

  const getPresetName = (preset: (typeof LLM_PRESETS)[number]) =>
    preset.nameKey ? t(preset.nameKey) : preset.staticName ?? preset.id;

  const handleApplyPreset = (preset: (typeof LLM_PRESETS)[number]) => {
    setBaseUrl(preset.baseUrl);
    setModel(preset.model);
    const local =
      /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/|$)/i.test(
        preset.baseUrl
      );
    const name = getPresetName(preset);
    setFeedback({
      type: "success",
      text: local
        ? t("settings.presetAppliedLocal", { name })
        : t("settings.presetAppliedRemote", { name }),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await api.saveLlmSettings(baseUrl, model, apiKey);
      setHasKey(updated.has_api_key);
      setApiKey("");
      setFeedback({
        type: "success",
        text: t("settings.savedMsg"),
      });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const msg = await api.testLlmSettings(baseUrl, model, apiKey);
      setFeedback({ type: "success", text: msg });
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    } finally {
      setTesting(false);
    }
  };

  const handleOpenDataDir = async () => {
    try {
      await api.openDataDir();
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    }
  };

  const handleOpenSshKeysDir = async () => {
    try {
      await api.openSshKeysDir();
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    }
  };

  const handleLockVault = async () => {
    try {
      const next = await api.lockVault();
      onStorageStatusChange?.(next);
    } catch (err) {
      setFeedback({ type: "error", text: String(err) });
    }
  };

  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwFeedback(null);
    if (!currentPassword) {
      setPwFeedback({ type: "error", text: t("settings.errCurrentPwEmpty") });
      return;
    }
    if (newPassword.trim().length < 6) {
      setPwFeedback({ type: "error", text: t("settings.errNewPwShort") });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwFeedback({ type: "error", text: t("settings.errNewPwMismatch") });
      return;
    }
    setChangingPw(true);
    try {
      const msg = await api.changeMasterPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPwFeedback({ type: "success", text: msg });
    } catch (err) {
      setPwFeedback({ type: "error", text: String(err) });
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {t("settings.title")}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t("settings.subtitle")}</p>
      </div>

      {/* Interface & AI Output Language Selector */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Globe className="h-4 w-4 text-blue-600" />
          {t("settings.languageTitle")}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          {t("settings.languageDesc")}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {LOCALE_OPTIONS.map((opt) => {
            const active = locale === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLocale(opt.code)}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  active
                    ? "border-blue-500 bg-blue-50 text-blue-700 ring-1 ring-blue-200"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50/40"
                }`}
              >
                {active && <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {/* One-Click Provider Presets */}
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            {t("settings.presetsLabel")}
          </div>
          <div className="flex flex-wrap gap-2">
            {LLM_PRESETS.map((p) => {
              const active =
                baseUrl.trim().replace(/\/$/, "") === p.baseUrl &&
                model.trim() === p.model;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleApplyPreset(p)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? "border-blue-500 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
                  }`}
                >
                  <span>{getPresetName(p)}</span>
                  {p.recommended && (
                    <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">
                      {t("settings.presetRecommended")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            {t("settings.baseUrlLabel")}
          </label>
          <input
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder={t("settings.baseUrlPlaceholder")}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            {t("settings.modelLabel")}
          </label>
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={t("settings.modelPlaceholder")}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label className="mb-1 flex items-center justify-between text-sm font-medium text-slate-700">
            <span>
              {t("settings.apiKeyLabel")}
              {isLocalEndpoint ? t("settings.apiKeyLocalOptional") : ""}
            </span>
            {hasKey && (
              <span className="inline-flex items-center gap-1 text-xs font-normal text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t("settings.apiKeySavedHint")}
              </span>
            )}
          </label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={
              isLocalEndpoint
                ? t("settings.apiKeyPlaceholderLocal")
                : hasKey
                ? t("settings.apiKeyPlaceholderSaved")
                : "sk-..."
            }
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {feedback && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {t("settings.btnSave")}
          </button>
          <button
            type="button"
            disabled={testing}
            onClick={handleTest}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {testing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PlugZap className="h-4 w-4" />
            )}
            {t("settings.btnTest")}
          </button>
        </div>
      </form>

      {/* Local Security Status Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            {t("settings.securityTitle")}
          </div>
          {storageStatus?.db_unlocked && (
            <button
              type="button"
              onClick={handleLockVault}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
            >
              <Lock className="h-3.5 w-3.5 text-amber-600" />
              {t("settings.btnLockNow")}
            </button>
          )}
        </div>
        <div className="mt-3 space-y-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50/70 px-3.5 py-2.5">
            <span className="flex items-center gap-1.5 font-medium text-emerald-900">
              <Database className="h-4 w-4 text-emerald-600" />
              {t("settings.dbEncryptionLabel")}
            </span>
            <span className="font-medium text-emerald-800">
              {t("settings.dbEncryptionValue")}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
            <span className="flex items-center gap-1.5">
              <KeyRound className="h-4 w-4 text-slate-400" />
              {t("settings.credBackendLabel")}
            </span>
            <span className="font-medium text-slate-800">
              {storageStatus?.backend === "system_keyring"
                ? t("settings.credBackendKeyring")
                : t("settings.credBackendVault")}
            </span>
          </div>
          {storageStatus?.data_dir && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
              <span className="text-slate-600">
                {t("settings.dataDirLabel")}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <code className="break-all font-mono text-[11px] text-slate-800">
                  {storageStatus.data_dir}
                </code>
                <button
                  type="button"
                  onClick={handleOpenDataDir}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  <FolderOpen className="h-3 w-3 text-blue-600" />
                  {t("settings.btnOpenDir")}
                </button>
              </div>
            </div>
          )}
          {storageStatus?.ssh_keys_dir && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5">
              <span className="text-slate-600">
                {t("settings.sshKeysDirLabel")}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <code className="break-all font-mono text-[11px] text-slate-800">
                  {storageStatus.ssh_keys_dir}
                </code>
                <button
                  type="button"
                  onClick={handleOpenSshKeysDir}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  <FolderOpen className="h-3 w-3 text-emerald-600" />
                  {t("settings.btnOpenKeysDir")}
                </button>
              </div>
            </div>
          )}
          <p className="leading-relaxed text-slate-500">
            {t("settings.privacyRedline")}
          </p>
        </div>
      </div>

      {/* Master Password Rotation Card */}
      <form
        onSubmit={handleChangeMasterPassword}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Lock className="h-4 w-4 text-blue-600" />
              {t("settings.changePwTitle")}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {t("settings.changePwDesc")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMasterPw((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
          >
            {showMasterPw ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                {t("common.hide")}
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                {t("common.show")}
              </>
            )}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {t("settings.currentPwLabel")}
            </label>
            <input
              type={showMasterPw ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={t("settings.currentPwPlaceholder")}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {t("settings.newPwLabel")}
            </label>
            <input
              type={showMasterPw ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t("settings.newPwPlaceholder")}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {t("settings.confirmNewPwLabel")}
            </label>
            <input
              type={showMasterPw ? "text" : "password"}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder={t("settings.confirmNewPwPlaceholder")}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {pwFeedback && (
          <div
            className={`rounded-xl border px-3.5 py-2 text-xs ${
              pwFeedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {pwFeedback.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={
              changingPw ||
              !currentPassword ||
              !newPassword ||
              !confirmNewPassword
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {changingPw ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <KeyRound className="h-3.5 w-3.5" />
            )}
            {changingPw
              ? t("settings.btnUpdatingPw")
              : t("settings.btnUpdatePw")}
          </button>
        </div>
      </form>
    </div>
  );
};
