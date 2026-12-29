import type { TranslationKey } from "./zh-CN";

export const en: Record<TranslationKey, string> = {
  // Brand & App Shell
  "app.title": "VPS Upgrade Advisor",
  "app.brandShort": "VPS Upgrade Advisor",
  "app.subtitle": "Multi-Distro Linux · v0.8.2",
  "app.initLoading": "Initializing local secure environment...",
  "app.nav.overview": "Server Overview",
  "app.nav.audit": "Audit & Guard Logs",
  "app.nav.settings": "AI & Security Settings",
  "app.lockButton": "Lock Local Database",
  "app.sidebarPrivacyNote":
    "SSH login info is locally encrypted with a random key; sensitive data is never sent to AI.",
  "app.migrationBanner":
    "Security migration complete: automatically encrypted SSH login info for {count} existing server(s) with a 256-bit random key (AES-256-GCM) and scrubbed legacy plaintext traces.",

  // Common Actions & Labels
  "common.cancel": "Cancel",
  "common.close": "Close",
  "common.gotIt": "Got it",
  "common.refresh": "Refresh",
  "common.copy": "Copy",
  "common.copied": "Copied",
  "common.copyCommand": "Copy Command",
  "common.clear": "Clear",
  "common.show": "Show",
  "common.hide": "Hide",
  "common.browse": "Browse...",
  "common.browseShort": "Browse...",
  "common.unknown": "Unknown",
  "common.noOutput": "(no output)",
  "common.noStdout": "(no stdout)",
  "common.language": "UI & AI Language",

  // Unlock / Master Password Gate
  "unlock.firstSetupTitle": "Set Local Master Password",
  "unlock.unlockTitle": "Unlock Local Encrypted Database",
  "unlock.subtitle": "VPS Upgrade Advisor · Random-Key AES-256-GCM Protection",
  "unlock.firstSetupDesc":
    "First-time encrypted storage setup: the app generates a 256-bit random key to encrypt SSH login info in SQLite (IP, port, username, private key path, fingerprint) and wraps it with your master password (Argon2id).",
  "unlock.upgradeFallbackDesc":
    "An existing local encrypted vault was detected. Enter your current master password to unlock and upgrade SQLite SSH field encryption.",
  "unlock.regularDesc":
    "Your master password is required on startup to unwrap the local random key. Closing or locking immediately wipes the key from memory.",
  "unlock.legacyTitle": "Legacy Server Data Detected",
  "unlock.legacyDesc":
    "After setting a master password, existing servers' SSH info will be automatically migrated to encrypted storage and disk plaintext traces will be scrubbed. All servers and audit logs are preserved.",
  "unlock.passwordLabelSetup": "Master Password (at least 6 characters)",
  "unlock.passwordLabel": "Master Password",
  "unlock.passwordPlaceholderSetup": "Enter at least 6 characters",
  "unlock.passwordPlaceholder": "Enter local master password",
  "unlock.confirmLabel": "Confirm Master Password",
  "unlock.confirmPlaceholder": "Re-enter master password",
  "unlock.hidePassword": "Hide password",
  "unlock.showPassword": "Show password",
  "unlock.errTooShort": "Master password must be at least 6 characters.",
  "unlock.errMismatch": "Master passwords do not match.",
  "unlock.submittingSetup": "Initializing random key & encrypting...",
  "unlock.submittingUnlock": "Verifying & unlocking...",
  "unlock.submitSetup": "Enable Encryption & Enter",
  "unlock.submitUnlock": "Unlock & Enter",
  "unlock.footerNote":
    "Your master password only unwraps keys locally and is never uploaded. If forgotten, the local encrypted database cannot be recovered — please keep encrypted backups regularly.",

  // Server Status & Decision Badges
  "status.online": "Online",
  "status.unknown": "Uninspected",
  "status.needs_credentials": "Needs Credentials",
  "status.needs_fingerprint": "Verify Host Key",
  "status.fingerprint_changed": "Host Key Changed",
  "status.auth_failed": "Auth Failed",
  "status.port_unreachable": "Unreachable",

  "decision.upgrade_now": "Safe to Upgrade",
  "decision.security_only": "Security Only",
  "decision.snapshot_first": "Snapshot First",
  "decision.hold": "Hold",

  "decisionTitle.upgrade_now": "Safe to Upgrade Now",
  "decisionTitle.security_only": "Install Security Patches Only",
  "decisionTitle.snapshot_first": "Take a Snapshot Before Upgrading",
  "decisionTitle.hold": "Hold Off on Upgrading",

  "decisionBadge.upgrade_now": "Upgrade Recommended",
  "decisionBadge.security_only": "Security Patches Only",
  "decisionBadge.snapshot_first": "Snapshot First",
  "decisionBadge.hold": "Hold",

  "risk.low": "Low Risk",
  "risk.medium": "Medium Risk",
  "risk.high": "High Risk",

  "followup.status.normal": "Normal",
  "followup.status.attention": "Needs Attention",
  "followup.status.action_needed": "Action Needed",

  "diag.status.normal": "Healthy",
  "diag.status.attention": "Needs Attention",
  "diag.status.action_needed": "Action Needed",

  // Control Panels
  "panel.bt_panel": "BT Panel (BaoTa)",
  "panel.aapanel": "aaPanel",
  "panel.1panel": "1Panel",
  "panel.cyberpanel": "CyberPanel",
  "panel.webmin": "Webmin",
  "panel.plesk": "Plesk",
  "panel.cpanel": "cPanel",
  "panel.directadmin": "DirectAdmin",

  // Safety Guard Rule Codes
  "guard.rm_force_recursive":
    "Force-recursive deletion detected (rm -rf / --no-preserve-root), which can irreversibly wipe system or business data.",
  "guard.find_delete_system":
    "Bulk deletion via find -delete on root or system directories detected, which can destroy the OS.",
  "guard.sshd_config_edit":
    "SSH configuration edit detected; a mistake here can permanently lock you out of remote SSH access.",
  "guard.system_auth_file":
    "Modification of system auth/sudoers/fstab files detected, which can break privilege escalation or boot.",
  "guard.firewall_lockout":
    "Firewall enable/modify/reset detected; without allowing your SSH port first (or on servers running BT/1Panel/aaPanel), this can immediately lock you out.",
  "guard.disk_format":
    "Low-level disk format or overwrite command detected, which can destroy system partitions.",
  "guard.pipe_to_shell":
    "Piping downloaded or Base64-decoded content directly into a shell/interpreter poses severe security risks.",
  "guard.chmod_777_system":
    "Granting 777 permissions to root or critical system directories breaks system security and SSH authentication.",
  "guard.chown_recursive_system":
    "Recursive ownership change (chown -R) on system directories breaks sudo, SSH, and core services.",
  "guard.crontab_clear":
    "Crontab wipe command (crontab -r) detected, which irreversibly deletes all scheduled jobs for the user.",
  "guard.poweroff_shutdown":
    "Shutdown command detected; the server will go offline and require rebooting from the cloud console.",
  "guard.fork_bomb":
    "Fork bomb pattern detected, which will exhaust resources and freeze the server.",
  "guard.rm_split_flags":
    "Recursive force or system-path deletion detected (rm -r -f / system path), risking irreversible data loss.",
  "guard.reboot_system":
    "This command will reboot the server, causing a brief service interruption.",
  "guard.major_dist_upgrade":
    "Major distribution/dependency upgrade detected; take a snapshot in your cloud console first.",

  // Local Risk Flags
  "flag.disk_critically_low":
    "Root filesystem space critically low (<2 GB or ≥90% used)",
  "flag.disk_low": "Root filesystem space is running low",
  "flag.memory_critically_low": "Available memory critically low (<256 MB)",
  "flag.os_eol_or_near_eol":
    "OS version is approaching or past End of Life (EOL)",
  "flag.reboot_pending": "System has a pending reboot required",
  "flag.has_security_updates": "Security updates are waiting to be installed",

  // Security Baseline Warnings
  "warning.control_panel_firewall_caution":
    "Control panel detected: firewall rules are likely panel-managed. Only open/close ports in the panel's Security/Firewall UI or your cloud Security Group — never run ufw enable or reset iptables from CLI.",
  "warning.panel_managed_firewall_check":
    "No CLI firewall rules detected, but a control panel is installed. Please verify firewall port rules in your panel UI and cloud Security Group.",
  "warning.firewall_permission_unknown":
    "Current non-root user lacks passwordless sudo to inspect firewall status. Please verify via your cloud Security Group or an admin account.",
  "warning.firewall_inactive":
    "No active host firewall detected (ufw / firewalld / nftables / iptables). Confirm your cloud Security Group policy, or allow your SSH port before enabling a firewall.",
  "warning.fail2ban_inactive":
    "Fail2ban is not running; public SSH ports are exposed to automated brute-force password attacks.",
  "warning.ssh_root_password_enabled":
    "Direct root password login over SSH is enabled. Switch to a strong password or SSH key authentication.",
  "warning.ssh_password_auth_enabled":
    "SSH password authentication is enabled. Ensure strong passwords or switch to SSH keys.",
  "warning.ssh_default_port_22":
    "SSH is listening on default port 22 (more frequently scanned by bots).",
  "warning.database_port_publicly_exposed":
    "Database ports (3306/5432/6379/27017) appear exposed publicly. Strongly recommend binding to localhost only.",

  // Overview Page
  "overview.title": "Server Overview",
  "overview.subtitle":
    "Read-only fleet inspection, security baseline & one-click diagnostics for Debian / Ubuntu / Rocky / Alma / CentOS / Alpine",
  "overview.btnImport": "Import",
  "overview.btnImportTitle":
    "Import encrypted backup (.vpsbak) or legacy JSON / CSV files (auto-detects UTF-8 / GBK)",
  "overview.btnExport": "Encrypted Backup",
  "overview.btnExportTitle":
    "Export an AES-256-GCM encrypted backup (.vpsbak) with a random key or custom passphrase",
  "overview.btnInspectAll": "Inspect All",
  "overview.btnInspectingProgress": "Inspecting ({done}/{total})",
  "overview.btnAddServer": "Add Server",
  "overview.summary.online": "Online / Managed",
  "overview.summary.onlineUnit": "/ {total} hosts",
  "overview.summary.alerts": "Alerting Hosts",
  "overview.summary.alertsUnit": "(auto-pinned)",
  "overview.summary.security": "Security Patches",
  "overview.summary.securityUnit": "pending",
  "overview.summary.expiring": "Expiring in 30 Days",
  "overview.summary.expiringUnit": "hosts",
  "overview.sortCurrent": "Sort order: ",
  "overview.sortUrgency": "Urgent & alerting hosts pinned first",
  "overview.sortAdded": "Order added",
  "overview.sortSwitchToAdded": "Sort by Added",
  "overview.sortSwitchToUrgency": "Sort by Urgency",
  "overview.emptyTitle": "No VPS servers added yet",
  "overview.emptyDesc":
    "Click 'Add Server' (only 4 required fields) or 'Import' an existing backup to start inspecting.",
  "overview.emptyAction": "Add First Server",
  "overview.card.console": "Console",
  "overview.card.authKey": "SSH Key",
  "overview.card.authPassword": "Password",
  "overview.card.expiredDays": "Expired {days}d ago",
  "overview.card.expiresToday": "Expires today",
  "overview.card.expiresIn": "{days}d left ({date})",
  "overview.card.securityScore": "Score {score}",
  "overview.card.panelBadge": "Panel: {panels}",
  "overview.card.panelTooltip":
    "Control panel detected. Manage firewall ports via the panel UI or cloud Security Group; do not run ufw enable via CLI.",
  "overview.card.os": "OS",
  "overview.card.updates": "Updates / Sec",
  "overview.card.diskFree": "Free Disk",
  "overview.card.missingKeyHint":
    "Private key file not found on this machine (or passphrase required). Click 'Set Key' below to restore access.",
  "overview.card.missingPasswordHint":
    "Imported without SSH password. Click 'Set Password' below to resume read-only inspections.",
  "overview.card.notInspectedHint":
    "Not inspected yet. Click 'Inspect' below to fetch OS & security baseline.",
  "overview.card.edit": "Edit",
  "overview.card.switchToKey": "Switch to Key",
  "overview.card.disablePassword": "Disable Passwords",
  "overview.card.keySecurity": "Key Security",
  "overview.card.switchToKeyTitle":
    "Generate or deploy an SSH key, verify live login, and optionally disable password auth safely",
  "overview.card.manageKeyTitle":
    "Manage SSH keys, open the live key verification window, or disable password auth",
  "overview.card.delete": "Remove",
  "overview.card.fillKey": "Set Key",
  "overview.card.fillPassword": "Set Password",
  "overview.card.inspecting": "Inspecting...",
  "overview.card.inspect": "Inspect",
  "overview.card.viewAdvice": "AI Advice",
  "overview.missingKeysTitle":
    "⚠️ Backup warning: local private keys or SSH passwords for {count} host(s) were missing or unreadable and excluded from the .vpsbak file",
  "overview.missingKeysDesc":
    "Affected hosts: {labels}. Edit each host to check its key path or re-enter its SSH password, or restore credentials from an older backup before re-exporting.",
  "overview.importErrorsTitle": "Skipped invalid rows ({count}):",
  "overview.importErrorsMore": "...and {count} more omitted",
  "overview.toast.loadFailed": "Failed to load servers: {error}",
  "overview.toast.savedOnline": "'{label}' saved and verified online!",
  "overview.toast.updatedOnline": "'{label}' updated and verified online!",
  "overview.toast.savedProbeError": "Saved '{label}', but: {message}",
  "overview.toast.updatedProbeError": "Updated '{label}', but: {message}",
  "overview.toast.fpConfirmed": "Host key confirmed for '{label}'; server online.",
  "overview.toast.fpFailed": "Failed to confirm host key: {error}",
  "overview.toast.fillCredFirst":
    "Please fill credentials for '{label}' before inspecting.",
  "overview.toast.inspectDone": "Read-only inspection completed for '{label}'.",
  "overview.toast.inspectFailed": "Inspection failed: {error}",
  "overview.toast.allMissingCreds":
    "All servers are missing credentials. Click 'Set Password' or 'Set Key' on a card first.",
  "overview.toast.batchSkippedCreds": "{count} missing credentials skipped",
  "overview.toast.batchNeedsFp":
    "{count} need host key confirmation (click Inspect individually)",
  "overview.toast.batchDoneWithExtras":
    "Inspected {count} host(s) ({extras}); alerting hosts pinned to top.",
  "overview.toast.batchDone":
    "Completed read-only inspection for all {count} host(s); alerting hosts pinned to top.",
  "overview.toast.openDrawerFailed": "Failed to open decision drawer: {error}",
  "overview.toast.openUrlFailed": "Failed to open provider console URL: {error}",
  "overview.confirmDelete":
    "Remove server '{label}' and all its local inspection history?",
  "overview.toast.deleted": "Removed '{label}'.",
  "overview.toast.deleteFailed": "Delete failed: {error}",
  "overview.toast.importAdded": "{count} added",
  "overview.toast.importRecovered": "{count} existing host credential(s) recovered",
  "overview.toast.importRestoredKeys": "{count} SSH key(s) restored",
  "overview.toast.importRestoredPasswords": "{count} SSH password(s) restored",
  "overview.toast.importDuplicates": "{count} duplicate(s) skipped",
  "overview.toast.importInvalid": "{count} invalid",
  "overview.toast.importNeedsCreds":
    " ({count} marked 'Needs Credentials' — click card to complete)",
  "overview.toast.importSummary": "Import complete: {parts}{suffix}",
  "overview.toast.importEmpty": "No importable server records found in file.",
  "overview.toast.importCorruptBak":
    "The selected .vpsbak file is corrupted or not a valid encrypted backup.",
  "overview.toast.importFailed": "Import failed: {error}",
  "overview.toast.reinspectWithScore":
    "Re-inspected using new SSH key — security score: {score} / 100",
  "overview.toast.reinspectNoScore":
    "Re-inspected using new SSH key — baseline refreshed.",
  "overview.toast.exportBundledKeys": "{count} SSH private key(s) bundled",
  "overview.toast.exportBundledPasswords": "{count} SSH password(s) bundled",
  "overview.toast.exportNoKeys": "no SSH credentials bundled",
  "overview.toast.exportSuccessMissing":
    "Exported encrypted backup to {path} ({total} hosts, {keySummary}, {missing} host credential(s) missing — see warning above).",
  "overview.toast.exportSuccess":
    "Exported encrypted backup to {path} ({total} hosts, {keySummary}, Argon2id + AES-256-GCM). Keep your backup key safe!",

  // Audit Page
  "audit.title": "Audit & Guard Logs",
  "audit.subtitle":
    "Every executed command, high-risk block, and manual override is stored locally in SQLite",
  "audit.btnExport": "Encrypted Backup (.vpsbak)",
  "audit.loadFailed": "Failed to load audit logs: {error}",
  "audit.emptyTitle": "No execution logs yet",
  "audit.emptyDesc":
    "Commands executed or blocked by the safety guard in the decision drawer will appear here.",
  "audit.removedServer": "Removed Server",
  "audit.badgeBlocked": "Blocked",
  "audit.badgeSuccess": "OK (0)",
  "audit.badgeExitCode": "Exit {code}",
  "audit.badgeForceUnlocked": "High-Risk · Force Unlocked",
  "audit.exportMissing":
    "Exported encrypted backup to {path} ({total} hosts, {keySummary}). ⚠️ Missing local private keys or SSH passwords for: {labels}",
  "audit.exportSuccess":
    "Exported encrypted backup to {path} ({total} hosts, {keySummary}, Argon2id + AES-256-GCM; excludes LLM API keys).",

  // Settings Page
  "settings.title": "AI & Security Settings",
  "settings.subtitle":
    "Works with any OpenAI-compatible endpoint — pick a provider preset below to autofill",
  "settings.languageTitle": "Interface & AI Output Language",
  "settings.languageDesc":
    "Immediately updates the entire desktop UI and instructs AI upgrade advice, command follow-ups, and diagnostics to respond in the same language.",
  "settings.presetsLabel": "One-Click Provider Presets:",
  "settings.presetRecommended": "Popular",
  "settings.presetLocalOllama": "Local Ollama",
  "settings.presetSiliconFlow": "SiliconFlow",
  "settings.presetDashScope": "Alibaba DashScope (Qwen)",
  "settings.presetAppliedLocal":
    "Filled '{name}' local endpoint & model (no API key needed for local Ollama — click 'Test Connection' and save).",
  "settings.presetAppliedRemote":
    "Filled '{name}' Base URL & model. Paste your API Key, then test and save.",
  "settings.baseUrlLabel": "API Base URL",
  "settings.baseUrlPlaceholder":
    "e.g. https://api.openai.com/v1 or https://api.deepseek.com/v1",
  "settings.modelLabel": "Model Name",
  "settings.modelPlaceholder": "e.g. gpt-4o-mini, deepseek-chat",
  "settings.apiKeyLabel": "API Key",
  "settings.apiKeyLocalOptional": " (optional for localhost)",
  "settings.apiKeySavedHint": "Saved encrypted (leave blank to keep)",
  "settings.apiKeyPlaceholderLocal": "No API key needed for local Ollama",
  "settings.apiKeyPlaceholderSaved": "•••••••• (enter new key to replace)",
  "settings.btnSave": "Save Settings",
  "settings.btnTest": "Test Connection",
  "settings.savedMsg": "AI settings saved (API Key stored encrypted).",
  "settings.loadFailed": "Failed to load AI settings: {error}",
  "settings.securityTitle": "Local Encryption & Privacy Status",
  "settings.btnLockNow": "Lock Now (Wipe Keys in RAM)",
  "settings.dbEncryptionLabel": "SQLite SSH Info Encryption",
  "settings.dbEncryptionValue":
    "Enabled (256-bit random DEK + Argon2id master envelope + AES-256-GCM)",
  "settings.credBackendLabel": "Password / API Key Secret Backend",
  "settings.credBackendKeyring":
    "OS Credential Store (Windows Credential Manager / Linux Secret Service / macOS Keychain)",
  "settings.credBackendVault":
    "Local Encrypted Vault (Argon2id + AES-256-GCM atomic write + Zeroize)",
  "settings.dataDirLabel": "Local Data Directory (Encrypted SQLite & Audit)",
  "settings.btnOpenDir": "Open Folder",
  "settings.sshKeysDirLabel": "Managed SSH Keys Directory (Ed25519)",
  "settings.btnOpenKeysDir": "Open Keys Folder",
  "settings.privacyRedline":
    "Privacy & Security Redline: Core SSH login info in SQLite (IP, port, username, auth type, key path, host fingerprint) is always stored as ciphertext; .vpsbak exports use Argon2id + AES-256-GCM and bundle managed SSH keys and SSH login passwords (excluding LLM API keys); all LLM outbound payloads pass runtime DLP checks.",
  "settings.changePwTitle": "Change Local Master Password",
  "settings.changePwDesc":
    "Re-wraps the 256-bit random DEK envelope with a new master password — no need to re-import servers.",
  "settings.currentPwLabel": "Current Master Password",
  "settings.currentPwPlaceholder": "Enter current password",
  "settings.newPwLabel": "New Master Password (≥ 6 chars)",
  "settings.newPwPlaceholder": "Enter new password",
  "settings.confirmNewPwLabel": "Confirm New Password",
  "settings.confirmNewPwPlaceholder": "Re-enter new password",
  "settings.errCurrentPwEmpty": "Please enter your current master password.",
  "settings.errNewPwShort": "New master password must be at least 6 characters.",
  "settings.errNewPwMismatch": "New master passwords do not match.",
  "settings.btnUpdatingPw": "Updating...",
  "settings.btnUpdatePw": "Update Master Password",

  // Add / Edit Server Modal
  "serverModal.titleMissingKey": "Restore Server Private Key",
  "serverModal.titleMissingPw": "Enter Imported Server Password",
  "serverModal.titleEdit": "Edit Server",
  "serverModal.titleAdd": "Add Server",
  "serverModal.descMissingKey":
    "Local private key not found. Pick the key file below or re-import a .vpsbak backup containing keys.",
  "serverModal.descMissingPw":
    "Local SSH password is missing (e.g. from CSV/JSON or an older backup). Enter it below to encrypt locally and probe.",
  "serverModal.descEdit":
    "Update connection settings, credentials, or memo fields (leave password blank to keep).",
  "serverModal.descAdd":
    "Only 4 required fields — credentials are encrypted locally on this device.",
  "serverModal.bannerMissingKey":
    "This host uses SSH key authentication, but the local key file is missing. Select it under Advanced Options below, or re-import an encrypted .vpsbak backup with bundled keys.",
  "serverModal.bannerMissingPw":
    "Imported from backup without credentials. Enter the SSH password below (or switch to a private key) to resume inspections.",
  "serverModal.labelName": "1. Server Label",
  "serverModal.placeholderName": "e.g. Tokyo-01, Prod-Blog",
  "serverModal.labelHost": "2. IP Address",
  "serverModal.placeholderHost": "e.g. 203.0.113.10",
  "serverModal.labelPort": "3. Port",
  "serverModal.labelUsername": "Username",
  "serverModal.labelPassword": "4. SSH Password",
  "serverModal.labelPassphrase": "4. Key Passphrase (optional)",
  "serverModal.placeholderSwitchPw":
    "Enter SSH password when switching to password auth",
  "serverModal.placeholderMissingPw": "Enter SSH password for this server",
  "serverModal.placeholderClearPassphrase":
    "Saved key passphrase will be cleared on save",
  "serverModal.placeholderKeepUnchanged": "Leave blank to keep unchanged",
  "serverModal.placeholderEnterPw": "Enter login password",
  "serverModal.placeholderOptionalPassphrase":
    "Leave blank if key has no passphrase",
  "serverModal.clearPassphraseCheckbox":
    "Clear saved key passphrase (use unprotected key)",
  "serverModal.advancedToggle":
    "Asset Memo & Advanced (Expiry / Price / Private Key Auth)",
  "serverModal.labelRegion": "Region / Datacenter",
  "serverModal.placeholderRegion": "e.g. Tokyo, Frankfurt",
  "serverModal.labelPrice": "Billing Price",
  "serverModal.placeholderPrice": "e.g. $5/mo or $49/yr",
  "serverModal.labelExpires": "Renewal / Expiry Date",
  "serverModal.labelProviderUrl": "Cloud Console URL",
  "serverModal.authPasswordRadio": "Password Auth (Beginner-friendly)",
  "serverModal.authKeyRadio": "SSH Private Key File",
  "serverModal.labelKeyPath": "Local Private Key Path",
  "serverModal.placeholderKeyPath": "e.g. C:\\Users\\you\\.ssh\\id_ed25519",
  "serverModal.privacyNote":
    "A read-only SSH probe runs on save. IP, password, price, and expiry stay strictly local and are never sent to AI.",
  "serverModal.submitting": "Saving & probing...",
  "serverModal.submitEdit": "Save Changes & Probe",
  "serverModal.submitAdd": "Save & Probe",
  "serverModal.errPickFile": "Failed to open file dialog: {error}",
  "serverModal.errEmptyLabel": "Please enter a server label (e.g. Tokyo-01).",
  "serverModal.errInvalidIp": "Please enter a valid IPv4 or IPv6 address.",
  "serverModal.errInvalidPort": "Port must be between 1 and 65535.",
  "serverModal.errSwitchPwRequired":
    "SSH password is required when switching to password authentication.",
  "serverModal.errPwRequired": "Please enter the SSH password.",
  "serverModal.errKeyPathRequired": "Please select or enter a private key path.",
  "serverModal.errInvalidUrl":
    "Cloud console URL must start with https:// or http://.",

  // Fingerprint Dialog
  "fp.titleChanged": "WARNING: Server Host Key Fingerprint Changed",
  "fp.titleFirst": "First Connection: Verify Server Host Fingerprint",
  "fp.targetServer": "Target server: ",
  "fp.oldFingerprint": "Previously trusted fingerprint:",
  "fp.newFingerprint": "New fingerprint received:",
  "fp.serverFingerprint": "Server SHA256 fingerprint:",
  "fp.changedWarning":
    "Connection was automatically blocked. Only accept a changed fingerprint if you reinstalled the OS or replaced the host at this IP; otherwise click Cancel and check your network or cloud console.",
  "fp.firstInfo":
    "Confirming saves this fingerprint to your local trust store. Future connections verify it automatically to prevent MITM attacks.",
  "fp.confirmChanged": "I Reinstalled — Update Trusted Key",
  "fp.confirmFirst": "Trust Fingerprint & Continue",

  // Encrypted Backup Modals
  "backup.export.title": "Export Encrypted Backup (.vpsbak)",
  "backup.export.subtitle":
    "Full-package Argon2id + AES-256-GCM encryption — no plaintext IPs or keys on disk",
  "backup.export.keyLabel":
    "Backup Encryption Key (random strong key by default, or enter your own passphrase)",
  "backup.export.regenerate": "Regenerate",
  "backup.export.keyPlaceholder": "At least 6 characters",
  "backup.export.hideKey": "Hide key",
  "backup.export.showKey": "Show key",
  "backup.export.copyKey": "Copy Key",
  "backup.export.copyFailed":
    "Clipboard copy failed; please select and copy the key manually.",
  "backup.export.errTooShort":
    "Backup encryption key/passphrase must be at least 6 characters.",
  "backup.export.warnTitle":
    "Includes SSH private keys & login passwords — store this backup key securely!",
  "backup.export.warnDesc":
    "This .vpsbak file is encrypted with Argon2id + AES-256-GCM and automatically bundles local SSH private keys (with key passphrases) as well as SSH login passwords for password-auth hosts. LLM API keys are NOT included. The backup key is never written into the file and cannot be recovered if lost.",
  "backup.export.submitting": "Encrypting & saving...",
  "backup.export.submit": "Choose Location & Export",

  "backup.import.title": "Decrypt & Import Backup",
  "backup.import.selected": "Selected: {filename}",
  "backup.import.keyLabel": "Backup Decryption Key / Passphrase",
  "backup.import.keyPlaceholder":
    "e.g. VPS-XXXXX-XXXXX-XXXXX-XXXXX or custom passphrase",
  "backup.import.errEmpty": "Please enter the backup key or passphrase.",
  "backup.import.note":
    "Decryption happens entirely in local memory. Imports servers, asset memos, host fingerprints, and restores bundled SSH private keys & SSH login passwords locally.",
  "backup.import.submitting": "Decrypting & importing...",
  "backup.import.submit": "Decrypt & Import",

  // Diagnostic Panel & Security Baseline
  "diag.securityTitle": "Security Baseline Check (Read-Only)",
  "diag.securityScore": "Security Score {score} / 100",
  "diag.panelAlertTitle":
    "Control Panel Detected ({panels}) — Firewall Lockout Alert",
  "diag.panelAlertLead":
    "VPS hosts running a control panel usually manage firewall rules via the panel's built-in Security/Firewall module (backed by iptables / firewalld / ufw). ",
  "diag.panelAlertStrong":
    "NEVER run ufw enable, iptables flush, or firewall-cmd resets via CLI",
  "diag.panelAlertTail":
    ", as doing so can immediately lock out both SSH and panel ports! Manage ports solely through the panel UI or your cloud provider's Security Group.",
  "diag.metricFirewall": "Firewall",
  "diag.fwActive": "Active{backend}",
  "diag.fwNeedAdmin": "Requires sudo",
  "diag.fwCheckPanel": "Check Panel UI",
  "diag.fwInactive": "Inactive{backend}",
  "diag.fwNotInstalled": "Not Installed",
  "diag.metricFail2ban": "Brute-Force (Fail2ban)",
  "diag.fail2banActive": "Running",
  "diag.fail2banInactive": "Stopped",
  "diag.metricSshPw": "SSH Password Auth",
  "diag.sshPwDisabled": "Disabled (Safe)",
  "diag.sshPwEnabled": "Allowed",
  "diag.metricPorts": "Public Ports",
  "diag.portsNone": "None detected",
  "diag.keyCtaTitle": "Recommended Hardening: ",
  "diag.keyCtaDesc":
    "Generate & verify SSH key login in one click, then safely disable password auth with zero lockout risk.",
  "diag.keyCtaBtn": "Switch to SSH Keys",
  "diag.scenariosTitle": "One-Click Diagnostics (Read-Only + AI Explanation)",
  "diag.scenarioRunning": "Running read-only checks & AI analysis...",
  "diag.scenario.disk_full.title": "Disk Almost Full",
  "diag.scenario.disk_full.desc": "Locate large directories & Docker cache",
  "diag.scenario.high_load.title": "High CPU / Memory",
  "diag.scenario.high_load.desc": "Find top resource-consuming processes",
  "diag.scenario.service_down.title": "Service / Site Down",
  "diag.scenario.service_down.desc": "Inspect failed units & recent errors",
  "diag.scenario.reboot_check.title": "Reboot Assessment",
  "diag.scenario.reboot_check.desc": "Check reboot reason & service impact",
  "diag.hideRaw": "Hide raw output",
  "diag.showRaw": "View raw output",
  "diag.suggestedSteps": "Recommended next steps:",
  "diag.confirmExec": "Confirm Run",
  "diag.execSuggestion": "Run Step",
  "diag.blockedOutput": "Blocked by safety guard: {output}",
  "diag.exitCodeOutput": "[Exit {code}]",
  "diag.aiFallback":
    "Read-only check succeeded, but AI analysis failed ({reason}). Click top-right to view raw output.",
  "diag.aiFallbackDefault": "check AI settings",

  // Manual Command Panel
  "manual.title": "Run Manual Command",
  "manual.subtitle": "Protected by high-risk guard · Auto-logged to audit",
  "manual.quickLabel": "Quick read-only presets:",
  "manual.quick.disk": "Disk",
  "manual.quick.memory": "Memory",
  "manual.quick.load": "Load",
  "manual.quick.docker": "Docker",
  "manual.quick.failed": "Failed Units",
  "manual.placeholder":
    "Enter a command to execute on this VPS, e.g. df -h or systemctl status nginx",
  "manual.unlockHighRisk": "High-Risk Blocked · I Understand, Unlock",
  "manual.running": "Running...",
  "manual.confirmRun": "Confirm Execute Now",
  "manual.run": "Run Command",
  "manual.streaming": "Streaming live server output...",
  "manual.waitingOutput": "SSH session established, waiting for output...",
  "manual.blockedByGuard": "Blocked by local safety guard",
  "manual.doneExitCode": "Completed (exit code {code})",
  "manual.auditForceUnlocked": "High-risk override · Logged to audit",
  "manual.auditRecorded": "Logged to audit",
  "manual.aiHint":
    "Let AI sanitize output (hide IPs/keys) first, explain it clearly, and suggest next steps",
  "manual.aiAnalyzing": "AI analyzing output...",
  "manual.aiReanalyze": "Re-analyze Output",
  "manual.aiAnalyze": "AI Explain & Suggest Next Steps",
  "manual.aiCardTitle": "AI Output Analysis & Follow-Up",
  "manual.hideSanitized": "Hide sanitized output",
  "manual.showSanitized": "Inspect sanitized output sent to AI",
  "manual.nextSteps": "Suggested next steps:",
  "manual.fillAbove": "Fill into input",

  // Decision Drawer
  "drawer.anonId": "Anon ID {id}",
  "drawer.lastInspected": "Last inspected: {time}",
  "drawer.regenerate": "Regenerate Advice",
  "drawer.readyTitle": "Read-Only Inspection Ready for AI Analysis",
  "drawer.readyDesc":
    "Clicking below sends only the anonymized, sanitized summary to your AI model. Expand the preview below anytime to verify.",
  "drawer.analyzing": "Analyzing with AI...",
  "drawer.generateBtn": "Generate Upgrade Advice",
  "drawer.localRiskTitle": "Local Rule-Based Warnings",
  "drawer.preChecksTitle": "Pre-Upgrade Checks",
  "drawer.preChecksEmpty": "No special pre-checks required",
  "drawer.rollbackTitle": "Rollback & Recovery Hint",
  "drawer.rollbackDefault":
    "Create a disk snapshot in your cloud console first so you can roll back in one click if needed.",
  "drawer.stepsTitle": "Suggested Steps (Read-Only by Default, Per-Step Confirm)",
  "drawer.badgeHighRisk": "High-Risk Blocked",
  "drawer.badgeCaution": "Caution",
  "drawer.unlockBtn": "I Understand the Risk, Unlock",
  "drawer.execStep": "Run This Step",
  "drawer.streamingNotice":
    "Receiving live server output (do not close this window)...",
  "drawer.blockedByGuard": "Blocked by safety guard",
  "drawer.aiOutputHint":
    "Not sure what the output means? AI sanitizes IPs/keys first and explains the next steps.",
  "drawer.previewPayload":
    "Preview Sanitized JSON Sent to AI (No IPs / Labels / Passwords)",
  "drawer.metricsToggle": "View Detailed System Metrics",
  "drawer.metricOs": "Operating System",
  "drawer.metricKernel": "Kernel",
  "drawer.metricUpdates": "Updates / Security",
  "drawer.metricUpdatesVal": "{total} total / ",
  "drawer.metricSecurityVal": "{security} security",
  "drawer.metricDisk": "Root Disk Free",
  "drawer.metricDiskVal": "{free} GB ({used}% used)",
  "drawer.metricMemory": "Available / Total RAM",
  "drawer.metricServices": "Key Services",
  "drawer.metricServicesEmpty": "No common services detected",

  // SSH Key Wizard Modal
  "sshKey.title": "One-Click SSH Key Login Wizard",
  "sshKey.needFpTitle": "Confirm Server Host Fingerprint First",
  "sshKey.needFpDesc":
    "To prevent MITM attacks, trust this server's host fingerprint before deploying keys. Close this dialog, run 'Inspect' on the server card to trust its fingerprint, then return here.",
  "sshKey.step1Title": "Configure & Verify SSH Key Login",
  "sshKey.step1Ready": "Key Auth Active",
  "sshKey.step1Pending": "Not Configured",
  "sshKey.step1ReadyDefault":
    "This server is currently configured to connect using an SSH private key.",
  "sshKey.localKeyPath": "Local private key path:",
  "sshKey.copyPath": "Copy Path",
  "sshKey.openKeysDir": "Open Keys Folder",
  "sshKey.pubFingerprint": "Public key fingerprint: {fp}",
  "sshKey.backupNotice":
    "Important: Private keys stay strictly on this computer with restricted file permissions and are never uploaded. Before switching PCs, use 'Encrypted Backup (.vpsbak)' on the overview page to export everything including your managed keys.",
  "sshKey.rotateBtn": "Rotate / Replace Key",
  "sshKey.modeGenerateTitle": "Auto-Generate Dedicated Ed25519 Key",
  "sshKey.modeGenerateBadge": "Recommended",
  "sshKey.modeGenerateDesc":
    "One key per host, saved locally under .ssh/vps-advisor with public key deployed automatically.",
  "sshKey.modeExistingTitle": "Use Existing Local Private Key",
  "sshKey.modeExistingDesc":
    "Supports OpenSSH Ed25519 / RSA / ECDSA keys — uploads only the corresponding public key.",
  "sshKey.existingPathLabel": "Local Private Key File Path",
  "sshKey.existingPathPlaceholder": "e.g. C:\\Users\\you\\.ssh\\id_ed25519",
  "sshKey.existingPassphraseLabel":
    "Key Passphrase (leave blank if unprotected)",
  "sshKey.existingPassphrasePlaceholder": "Leave blank if no passphrase",
  "sshKey.genPassphraseToggle":
    "Advanced: protect the new private key with a passphrase (optional)",
  "sshKey.genPassphrasePlaceholder":
    "Optional extra passphrase for the private key file itself",
  "sshKey.genPassphraseHint":
    "Even without a passphrase, the key lives in a permission-hardened local folder and the app database is protected by your master password.",
  "sshKey.antiLockoutTitle": "Anti-Lockout Guarantee: ",
  "sshKey.antiLockoutDesc":
    "The wizard installs your public key into ~/.ssh/authorized_keys, then opens a brand-new independent SSH session to verify key login. Only after verification passes does it switch the local profile and remove the old password.",
  "sshKey.cancelRotate": "Cancel Rotation",
  "sshKey.step1Busy": "Deploying public key & verifying key connection...",
  "sshKey.step1SubmitGenerate": "Generate & Enable Key Login",
  "sshKey.step1SubmitExisting": "Deploy Public Key & Verify",
  "sshKey.errPickKey": "Failed to pick private key: {error}",
  "sshKey.errOpenKeysDir": "Failed to open keys folder: {error}",
  "sshKey.errNoExistingKey": "Please choose a local private key file first.",
  "sshKey.toastKeyReady":
    "'{label}' switched to SSH key authentication and verified online.",
  "sshKey.toastPwDisabled":
    "SSH password auth safely disabled on '{label}'. Re-inspect to refresh security score.",
  "sshKey.toastPwWritten":
    "SSH hardening config written for '{label}'. Check the status notice in the wizard.",

  "sshKey.step2Title": "Live SSH Key Verification Console (Independent Session)",
  "sshKey.step2Passed": "Verified ({ms}ms)",
  "sshKey.step2Failed": "Verification Failed",
  "sshKey.step2Locked": "Complete Step 1 First",
  "sshKey.step2Recommend": "Recommended Check",
  "sshKey.step2LockedHint":
    "After deploying your key in Step 1, open an independent publickey-only verification console here to test passwordless login.",
  "sshKey.step2DescLead": "Forces ",
  "sshKey.step2DescStrong": "publickey-only authentication",
  "sshKey.step2DescTail":
    " in a fresh independent SSH session — never falls back to password.",
  "sshKey.step2Verifying": "Verifying independent session...",
  "sshKey.step2Rerun": "Re-run Independent Test",
  "sshKey.step2Open": "Open SSH Verification Window",
  "sshKey.step2Latency": "Latency {ms} ms",
  "sshKey.step2RunningCmd":
    "Opening fresh publickey SSH session and running test command...",
  "sshKey.step2Connecting":
    "Loading local private key and opening independent SSH session...",
  "sshKey.step2OkBanner":
    "SSH key login verified! Confirmed passwordless publickey access works.",
  "sshKey.step2FailTitle":
    "SSH key login verification failed (do NOT disable password auth yet)",
  "sshKey.step2FailUnknown": "Unknown connection error",
  "sshKey.step2MatchedFp": "Matched host fingerprint: {fp}",
  "sshKey.step2QuickLabel": "Quick safe checks:",
  "sshKey.quick.identity": "Identity",
  "sshKey.quick.uptime": "Uptime & OS",
  "sshKey.quick.authKeys": "authorized_keys",
  "sshKey.quick.disk": "Root Disk",
  "sshKey.step2CmdPlaceholder":
    "Run a safe test command (e.g. hostname or ls -la) and press Enter...",
  "sshKey.step2RunTest": "Run Test",
  "sshKey.step2CliHint":
    "Or copy this command to test directly in PowerShell / Terminal:",
  "sshKey.step2CliCopied": "Copied CLI",
  "sshKey.step2CliCopy": "Copy SSH Command",

  "sshKey.step3Title": "Disable SSH Password Authentication (Anti-Brute-Force)",
  "sshKey.step3DisabledBadge": "Passwords Disabled (Secure)",
  "sshKey.step3AllowedBadge": "Passwords Still Allowed",
  "sshKey.step3OptionalBadge": "Optional Hardening",
  "sshKey.step3LockedHint":
    "Complete Step 1 and verify key login in Step 2 before deciding whether to disable server password login.",
  "sshKey.step3DisabledDefault":
    "SSH password authentication is disabled on this server — automated password brute-force bots are locked out!",
  "sshKey.step3BackupPath": "Config backup path: {path}",
  "sshKey.step3ReinspectDone":
    "Re-inspection complete — security score and baseline are now up to date!",
  "sshKey.step3ReinspectHint":
    "Click the button to run a read-only inspection with your new SSH key and refresh the security score.",
  "sshKey.step3Reinspecting": "Inspecting...",
  "sshKey.step3ReinspectAgain": "Refresh Score Again",
  "sshKey.step3ReinspectBtn": "Inspect Now & Refresh Score",
  "sshKey.step3ReinspectFailed": "Re-inspection failed: {error}",
  "sshKey.step3VerifiedOk":
    "Live publickey verification passed above ({ms} ms) — safe to proceed.",
  "sshKey.step3VerifiedFail":
    "The live key verification above just failed! Disabling password auth is temporarily locked to prevent lockout. Fix and re-verify above first.",
  "sshKey.step3VerifySuggest":
    "We recommend clicking 'Open SSH Verification Window' in Step 2 to confirm passwordless login before disabling passwords.",
  "sshKey.step3GuardTitle":
    "4-Layer Anti-Lockout Safeguards (Auto-Rollback on Failure):",
  "sshKey.step3Guard1":
    "Runs an independent SSH key pre-flight test before touching any server file.",
  "sshKey.step3Guard2":
    "Keeps control session #1 open, backs up /etc/ssh/sshd_config, and handles cloud-init sshd_config.d overrides.",
  "sshKey.step3Guard3":
    "Validates syntax with sshd -t and checks effective PubkeyAuthentication before reloading sshd.",
  "sshKey.step3Guard4":
    "Opens a brand-new independent session #2 immediately after reload; if anything fails, session #1 automatically restores the backup!",
  "sshKey.step3ConfirmCheck":
    "I have verified SSH key login works, understand password login will be disabled, and will keep encrypted .vpsbak backups of my local keys.",
  "sshKey.step3Busy": "Backing up, hardening & dual-session verifying...",
  "sshKey.step3Submit": "Safely Disable SSH Password Login",
  "sshKey.footerNote":
    "Private keys are never uploaded to AI; .vpsbak backups encrypt them with your separate backup key.",
  "sshKey.doneClose": "Done & Close",
};
