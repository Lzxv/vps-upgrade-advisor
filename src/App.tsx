import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Server,
  Settings,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { api } from "./api";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { useI18n } from "./i18n";
import { AuditPage } from "./pages/AuditPage";
import { OverviewPage } from "./pages/OverviewPage";
import { SettingsPage } from "./pages/SettingsPage";
import type { StorageStatus } from "./types";

type Tab = "overview" | "audit" | "settings";

export function App() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("overview");
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(
    null
  );
  const [masterPassword, setMasterPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [migratedCount, setMigratedCount] = useState<number | null>(null);

  useEffect(() => {
    api
      .getStorageStatus()
      .then(setStorageStatus)
      .catch(() => {
        // Running outside Tauri runtime (e.g. plain Vite preview)
        setStorageStatus({
          backend: "system_keyring",
          vault_unlocked: true,
          vault_initialized: true,
          db_unlocked: true,
          db_initialized: true,
          has_legacy_plaintext: false,
          migrated_servers: 0,
          data_dir: "",
          ssh_keys_dir: "",
        });
      });
  }, []);

  const isFirstTimeSetup = Boolean(
    storageStatus &&
      !storageStatus.db_initialized &&
      !(
        storageStatus.backend === "encrypted_file" &&
        storageStatus.vault_initialized
      )
  );

  const isUnlocked = Boolean(
    storageStatus &&
      storageStatus.db_unlocked &&
      (storageStatus.backend !== "encrypted_file" ||
        storageStatus.vault_unlocked)
  );

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError(null);

    if (isFirstTimeSetup) {
      if (masterPassword.trim().length < 6) {
        setUnlockError(t("unlock.errTooShort"));
        return;
      }
      if (masterPassword !== confirmPassword) {
        setUnlockError(t("unlock.errMismatch"));
        return;
      }
    }

    setUnlocking(true);
    try {
      const next = await api.unlockVault(masterPassword);
      setStorageStatus(next);
      setMasterPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      if (next.migrated_servers && next.migrated_servers > 0) {
        setMigratedCount(next.migrated_servers);
      }
    } catch (err) {
      setUnlockError(String(err));
    } finally {
      setUnlocking(false);
    }
  };

  const handleQuickLock = async () => {
    try {
      const next = await api.lockVault();
      setStorageStatus(next);
      setMigratedCount(null);
    } catch {
      // Ignore outside Tauri runtime
    }
  };

  // Show loading state before initial storage status resolves so locked DB queries never fire
  if (!storageStatus) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          {t("app.initLoading")}
        </div>
      </div>
    );
  }

  // Enforce master-password unlock on every startup before mounting any data-loading pages
  if (!isUnlocked) {
    const isUpgradingFallbackVault =
      !storageStatus.db_initialized &&
      storageStatus.backend === "encrypted_file" &&
      storageStatus.vault_initialized;

    return (
      <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 p-4 text-slate-900">
        <div className="absolute right-5 top-5">
          <LanguageSwitcher compact />
        </div>
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-xl"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {isFirstTimeSetup
                  ? t("unlock.firstSetupTitle")
                  : t("unlock.unlockTitle")}
              </h1>
              <p className="text-xs text-slate-500">{t("unlock.subtitle")}</p>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-slate-600">
            {isFirstTimeSetup
              ? t("unlock.firstSetupDesc")
              : isUpgradingFallbackVault
              ? t("unlock.upgradeFallbackDesc")
              : t("unlock.regularDesc")}
          </p>

          {storageStatus.has_legacy_plaintext && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
              <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {t("unlock.legacyTitle")}
              </div>
              <p className="mt-1 text-amber-800/90">{t("unlock.legacyDesc")}</p>
            </div>
          )}

          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isFirstTimeSetup
                  ? t("unlock.passwordLabelSetup")
                  : t("unlock.passwordLabel")}
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  autoFocus
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  placeholder={
                    isFirstTimeSetup
                      ? t("unlock.passwordPlaceholderSetup")
                      : t("unlock.passwordPlaceholder")
                  }
                  className="w-full rounded-xl border border-slate-200 py-2.5 pl-3.5 pr-9 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  title={
                    showPassword
                      ? t("unlock.hidePassword")
                      : t("unlock.showPassword")
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {isFirstTimeSetup && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {t("unlock.confirmLabel")}
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t("unlock.confirmPlaceholder")}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            )}
          </div>

          {unlockError && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
              {unlockError}
            </div>
          )}

          <button
            type="submit"
            disabled={
              unlocking ||
              !masterPassword ||
              (isFirstTimeSetup && !confirmPassword)
            }
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
          >
            {unlocking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            {unlocking
              ? isFirstTimeSetup
                ? t("unlock.submittingSetup")
                : t("unlock.submittingUnlock")
              : isFirstTimeSetup
              ? t("unlock.submitSetup")
              : t("unlock.submitUnlock")}
          </button>

          <div className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500">
            {t("unlock.footerNote")}
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-4 py-6">
        <div className="flex items-center gap-2.5 px-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <Shield className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">
              {t("app.brandShort")}
            </div>
            <div className="text-[11px] text-slate-400">
              {t("app.subtitle")}
            </div>
          </div>
        </div>

        <nav className="mt-8 space-y-1">
          <button
            type="button"
            onClick={() => setTab("overview")}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              tab === "overview"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Server className="h-4 w-4 shrink-0" />
            <span className="truncate">{t("app.nav.overview")}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              tab === "audit"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <ClipboardList className="h-4 w-4 shrink-0" />
            <span className="truncate">{t("app.nav.audit")}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("settings")}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              tab === "settings"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span className="truncate">{t("app.nav.settings")}</span>
          </button>
        </nav>

        <div className="mt-auto space-y-2.5">
          <LanguageSwitcher className="w-full" />
          <button
            type="button"
            onClick={handleQuickLock}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
          >
            <Lock className="h-3.5 w-3.5 text-amber-600" />
            {t("app.lockButton")}
          </button>
          <div className="rounded-xl bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-500">
            {t("app.sidebarPrivacyNote")}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto px-8 py-7">
        {migratedCount !== null && migratedCount > 0 && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                {t("app.migrationBanner", { count: migratedCount })}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMigratedCount(null)}
              className="shrink-0 font-medium text-emerald-700 underline hover:text-emerald-900"
            >
              {t("common.gotIt")}
            </button>
          </div>
        )}
        {tab === "overview" && <OverviewPage />}
        {tab === "audit" && <AuditPage />}
        {tab === "settings" && (
          <SettingsPage
            storageStatus={storageStatus}
            onStorageStatusChange={setStorageStatus}
          />
        )}
      </main>
    </div>
  );
}

export default App;
