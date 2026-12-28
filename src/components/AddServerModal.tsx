import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  FolderOpen,
  KeyRound,
  Loader2,
  Shield,
  X,
} from "lucide-react";
import { api } from "../api";
import { useI18n } from "../i18n";
import type { AddServerResult, ServerRecord } from "../types";

interface Props {
  open: boolean;
  editingServer?: ServerRecord | null;
  onClose: () => void;
  onSaved: (result: AddServerResult, isEdit: boolean) => void;
}

const IPV4_RE =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_RE = /^[0-9a-fA-F:]+$/;

function isValidIp(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (IPV4_RE.test(v)) return true;
  return v.includes(":") && IPV6_RE.test(v);
}

export const AddServerModal: React.FC<Props> = ({
  open,
  editingServer,
  onClose,
  onSaved,
}) => {
  const { t } = useI18n();
  const isEdit = Boolean(editingServer);
  const isMissingImportedCredentials =
    editingServer?.last_status === "needs_credentials";

  const [label, setLabel] = useState("");
  const [host, setHost] = useState("");
  const [port, setPort] = useState("22");
  const [username, setUsername] = useState("root");
  const [password, setPassword] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [authType, setAuthType] = useState<"password" | "private_key">(
    "password"
  );
  const [privateKeyPath, setPrivateKeyPath] = useState("");
  const [clearPassphrase, setClearPassphrase] = useState(false);

  // Optional local asset memo fields (never sent to LLM)
  const [regionTag, setRegionTag] = useState("");
  const [monthlyPrice, setMonthlyPrice] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [providerUrl, setProviderUrl] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setClearPassphrase(false);
    if (editingServer) {
      setLabel(editingServer.label);
      setHost(editingServer.host);
      setPort(String(editingServer.port));
      setUsername(editingServer.username);
      setPassword("");
      setAuthType(
        editingServer.auth_type === "private_key" ? "private_key" : "password"
      );
      setPrivateKeyPath(editingServer.private_key_path ?? "");
      setRegionTag(editingServer.region_tag ?? "");
      setMonthlyPrice(editingServer.monthly_price ?? "");
      setExpiresAt(editingServer.expires_at ?? "");
      setProviderUrl(editingServer.provider_url ?? "");
      setShowAdvanced(
        Boolean(
          editingServer.auth_type === "private_key" ||
            editingServer.region_tag ||
            editingServer.monthly_price ||
            editingServer.expires_at ||
            editingServer.provider_url
        )
      );
    } else {
      setLabel("");
      setHost("");
      setPort("22");
      setUsername("root");
      setPassword("");
      setShowAdvanced(false);
      setAuthType("password");
      setPrivateKeyPath("");
      setRegionTag("");
      setMonthlyPrice("");
      setExpiresAt("");
      setProviderUrl("");
    }
  }, [open, editingServer]);

  if (!open) return null;

  const isSwitchingToPassword = Boolean(
    isEdit &&
      editingServer &&
      editingServer.auth_type !== "password" &&
      authType === "password"
  );
  const canClearKeyPassphrase = Boolean(
    isEdit &&
      editingServer &&
      editingServer.auth_type === "private_key" &&
      authType === "private_key"
  );
  const passwordRequired =
    authType === "password" &&
    (!isEdit || isMissingImportedCredentials || isSwitchingToPassword);

  const handleBrowseKeyFile = async () => {
    try {
      const chosen = await api.pickPrivateKeyFile();
      if (chosen) {
        setPrivateKeyPath(chosen);
      }
    } catch (err) {
      setError(t("serverModal.errPickFile", { error: String(err) }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!label.trim()) {
      setError(t("serverModal.errEmptyLabel"));
      return;
    }
    if (!isValidIp(host)) {
      setError(t("serverModal.errInvalidIp"));
      return;
    }
    const portNum = Number(port);
    if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
      setError(t("serverModal.errInvalidPort"));
      return;
    }
    if (passwordRequired && !password) {
      setError(
        isSwitchingToPassword
          ? t("serverModal.errSwitchPwRequired")
          : t("serverModal.errPwRequired")
      );
      return;
    }
    if (authType === "private_key" && !privateKeyPath.trim()) {
      setError(t("serverModal.errKeyPathRequired"));
      return;
    }
    const trimmedUrl = providerUrl.trim();
    if (trimmedUrl && !/^https?:\/\/.+/i.test(trimmedUrl)) {
      setError(t("serverModal.errInvalidUrl"));
      return;
    }

    setSubmitting(true);
    try {
      const commonAssets = {
        expires_at: expiresAt.trim() || null,
        monthly_price: monthlyPrice.trim() || null,
        provider_url: trimmedUrl || null,
        region_tag: regionTag.trim() || null,
      };

      const res =
        isEdit && editingServer
          ? await api.updateServer({
              id: editingServer.id,
              label: label.trim(),
              host: host.trim(),
              port: portNum,
              username: username.trim() || "root",
              password: clearPassphrase ? null : password || null,
              clear_passphrase: canClearKeyPassphrase && clearPassphrase,
              auth_type: authType,
              private_key_path:
                authType === "private_key" ? privateKeyPath.trim() : null,
              ...commonAssets,
            })
          : await api.addServer({
              label: label.trim(),
              host: host.trim(),
              port: portNum,
              username: username.trim() || "root",
              password,
              auth_type: authType,
              private_key_path:
                authType === "private_key" ? privateKeyPath.trim() : null,
              ...commonAssets,
            });
      onSaved(res, isEdit);
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isMissingImportedCredentials
                ? authType === "private_key"
                  ? t("serverModal.titleMissingKey")
                  : t("serverModal.titleMissingPw")
                : isEdit
                ? t("serverModal.titleEdit")
                : t("serverModal.titleAdd")}
            </h2>
            <p className="text-xs text-slate-500">
              {isMissingImportedCredentials
                ? authType === "private_key"
                  ? t("serverModal.descMissingKey")
                  : t("serverModal.descMissingPw")
                : isEdit
                ? t("serverModal.descEdit")
                : t("serverModal.descAdd")}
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

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {isMissingImportedCredentials && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {authType === "private_key"
                  ? t("serverModal.bannerMissingKey")
                  : t("serverModal.bannerMissingPw")}
              </span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              {t("serverModal.labelName")}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={t("serverModal.placeholderName")}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                {t("serverModal.labelHost")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder={t("serverModal.placeholderHost")}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                {t("serverModal.labelPort")}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                {t("serverModal.labelUsername")}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                {authType === "password"
                  ? t("serverModal.labelPassword")
                  : t("serverModal.labelPassphrase")}{" "}
                {passwordRequired && <span className="text-rose-500">*</span>}
              </label>
              <input
                type="password"
                autoFocus={
                  isMissingImportedCredentials || isSwitchingToPassword
                }
                disabled={canClearKeyPassphrase && clearPassphrase}
                value={clearPassphrase ? "" : password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  isSwitchingToPassword
                    ? t("serverModal.placeholderSwitchPw")
                    : isMissingImportedCredentials && authType === "password"
                    ? t("serverModal.placeholderMissingPw")
                    : canClearKeyPassphrase && clearPassphrase
                    ? t("serverModal.placeholderClearPassphrase")
                    : isEdit
                    ? t("serverModal.placeholderKeepUnchanged")
                    : authType === "password"
                    ? t("serverModal.placeholderEnterPw")
                    : t("serverModal.placeholderOptionalPassphrase")
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-400"
              />
              {canClearKeyPassphrase && (
                <label className="mt-1.5 flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-500">
                  <input
                    type="checkbox"
                    checked={clearPassphrase}
                    onChange={(e) => {
                      setClearPassphrase(e.target.checked);
                      if (e.target.checked) setPassword("");
                    }}
                  />
                  <span>{t("serverModal.clearPassphraseCheckbox")}</span>
                </label>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between text-xs font-medium text-slate-600"
            >
              <span>{t("serverModal.advancedToggle")}</span>
              {showAdvanced ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-3 border-t border-slate-200/70 pt-3">
                {/* Asset Memo */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">
                      {t("serverModal.labelRegion")}
                    </label>
                    <input
                      type="text"
                      value={regionTag}
                      onChange={(e) => setRegionTag(e.target.value)}
                      placeholder={t("serverModal.placeholderRegion")}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">
                      {t("serverModal.labelPrice")}
                    </label>
                    <input
                      type="text"
                      value={monthlyPrice}
                      onChange={(e) => setMonthlyPrice(e.target.value)}
                      placeholder={t("serverModal.placeholderPrice")}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">
                      {t("serverModal.labelExpires")}
                    </label>
                    <input
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-600">
                      {t("serverModal.labelProviderUrl")}
                    </label>
                    <input
                      type="url"
                      value={providerUrl}
                      onChange={(e) => setProviderUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Auth Type */}
                <div className="border-t border-slate-200/70 pt-2.5">
                  <div className="flex flex-wrap gap-4 text-xs">
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        checked={authType === "password"}
                        onChange={() => setAuthType("password")}
                      />
                      <span>{t("serverModal.authPasswordRadio")}</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        checked={authType === "private_key"}
                        onChange={() => setAuthType("private_key")}
                      />
                      <span>{t("serverModal.authKeyRadio")}</span>
                    </label>
                  </div>

                  {authType === "private_key" && (
                    <div className="mt-2.5">
                      <label className="mb-1 block text-xs text-slate-600">
                        {t("serverModal.labelKeyPath")}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={privateKeyPath}
                          onChange={(e) => setPrivateKeyPath(e.target.value)}
                          placeholder={t("serverModal.placeholderKeyPath")}
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-mono outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          onClick={handleBrowseKeyFile}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
                          {t("common.browse")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center gap-2 rounded-xl bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-800">
            <Shield className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{t("serverModal.privacyNote")}</span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting
                ? t("serverModal.submitting")
                : isEdit
                ? t("serverModal.submitEdit")
                : t("serverModal.submitAdd")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
