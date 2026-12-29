# Changelog

All notable changes to **VPS Upgrade Advisor** are documented in this file.

## [0.8.2] - 2026-12-29

### Fixed
- **In-Place SSH Password Disaster Recovery**: Importing a `.vpsbak` backup now automatically recovers missing SSH passwords in-place even if the existing server record is still marked `online` or `auth_failed` (not only `needs_credentials`), and cleanly updates `auth_type` / clears stale `private_key_path` when switching an existing host back to password authentication.
- **Zeroize Sensitive Backup Structs in Memory**: Implemented `Drop` with `zeroize::Zeroize` on `ImportServerItem` and `ExportServerItem` so decrypted `ssh_password`, `private_key_pem`, and `private_key_passphrase` are securely wiped from RAM immediately after export/import.
- **Missing SSH Password Export Alerts**: Export now tracks `missing_password_labels` alongside `missing_key_labels` and warns the user in the UI banner & toast if any password-authenticated server had no stored password to bundle into `.vpsbak`.
- **Docs & i18n Copy Sync**: Updated all 4 locale files (`zh-CN`, `en`, `zh-TW`, `ja`), `README*.md`, and `项目说明.md` to accurately reflect `.vpsbak` bundling both SSH private keys and SSH login passwords (excluding LLM API keys) and `v0.8.2` release links.

## [0.8.1] - 2026-12-29

### Fixed
- **Complete Windows Uninstall Data Cleanup**: Added NSIS `NSIS_HOOK_POSTUNINSTALL` hook (`src-tauri/nsis-hooks.nsh`) so selecting "Delete application data" during uninstall or reinstall now cleanly removes `%LOCALAPPDATA%\vps-upgrade-advisor` (SQLite DB + `vault.enc`), WebView2/Tauri data folders, `%USERPROFILE%\.ssh\vps-advisor` managed SSH keys, and `com.local.vps-upgrade-advisor` entries in Windows Credential Manager (works across all Windows display languages; never runs on in-place `/UPDATE` upgrades).
- **Encrypted Backup (`.vpsbak`) Now Includes SSH Login Passwords**: Password-authenticated servers now have their SSH passwords encrypted inside `.vpsbak` (Argon2id + AES-256-GCM) alongside SSH private keys and key passphrases, and automatically restored on import or in-place disaster recovery (still excluding LLM API keys; plaintext CSV/JSON imports continue to reject embedded credentials).

## [0.8.0] - 2026-12-28

### Added
- **Full 4-Language Internationalization (`zh-CN`, `en`, `zh-TW`, `ja`)**:
  - Complete desktop UI translation across all pages, modals, security baseline warnings, control-panel alerts, and safety guard rule codes.
  - Persistent language selector available on the Master Password unlock screen, sidebar footer, and Settings page (stored in local SQLite `app_settings`, zero `localStorage` usage).
  - AI prompts for upgrade decisions, command output follow-ups, and one-click diagnostics automatically follow the selected UI language.
  - Multi-language Windows NSIS installer selector (`SimpChinese`, `English`, `TradChinese`, `Japanese`).
- **Open-Source Release (GNU GPL v3.0)**:
  - Added official GNU General Public License v3.0 (`LICENSE`).
  - Added multilingual READMEs (`README.md`, `README.zh-CN.md`, `README.zh-TW.md`, `README.ja.md`), `CONTRIBUTING.md`, `SECURITY.md`, `CHANGELOG.md`, GitHub Issue/PR templates, and automated CI workflow.

## [0.7.0] - 2026-12-27

### Added
- **Live SSH Key Login Verification Console** inside the One-Click SSH Key Wizard (independent `auth=publickey` session with quick safe test commands, custom command test box, latency display, and copyable PowerShell/CLI command).
- **Control-Panel Firewall Lockout Detection** for BT Panel (BaoTa), aaPanel, 1Panel, CyberPanel, Webmin, Plesk, cPanel, and DirectAdmin with dedicated anti-lockout warnings and smarter baseline scoring.
- Expanded `safety_guard` firewall lockout rules (`ufw enable/reset`, `iptables -F`, `ip6tables -F`, `nft flush`, `systemctl start/enable ufw|firewalld`) and split-flag `rm` bypass detection.

## [0.6.0] - 2026-12-26

### Added
- **One-Click SSH Key Login Wizard** with per-host Ed25519 key generation, existing OpenSSH key import, independent verification, and 4-layer anti-lockout password-auth hardening with automatic rollback.
- Automatic bundling and restoration of managed SSH private keys inside `.vpsbak` encrypted backups.

## [0.5.0] - 2026-12-26

### Added
- **Local SQLite SSH Field Encryption** using a 256-bit random DEK (AES-256-GCM) wrapped by a master password (Argon2id), with automatic legacy migration and one-click database lock.
- **Encrypted Backup Export & Import (`.vpsbak`)** using Argon2id + AES-256-GCM.

## [0.4.0] - 2026-12-25

### Added
- Multi-distro Linux inspection (Debian, Ubuntu, Rocky, Alma, CentOS, Alpine), security baseline scoring, 4 one-click diagnostic scenarios, live streaming command output, and local asset memo fields.

## [0.3.0] - 2026-12-25

### Added
- Direct manual command execution panel protected by the local safety guard, with post-execution AI output interpretation and follow-up suggestions.

## [0.2.0] - 2026-12-25

### Added
- Post-command AI follow-up analysis, server export/import, and enhanced security DLP audit.

## [0.1.0] - 2026-12-25

### Added
- Initial local-first Tauri v2 + Rust + React desktop application for read-only VPS inspection, AI upgrade advice, and Windows NSIS installer packaging.
