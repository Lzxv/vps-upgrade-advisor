<div align="center">

# VPS Upgrade Advisor

**Local-First, Encrypted Multi-VPS Linux Operations, SSH Hardening & AI Upgrade Decision Desktop App**

[![Website](https://img.shields.io/badge/Website-aivps.idu5.com-2563EB?style=flat)](https://aivps.idu5.com/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React + TypeScript](https://img.shields.io/badge/React-18%20%2B%20TS-61DAFB?logo=react&logoColor=black)](https://react.dev)

[Official Website](https://aivps.idu5.com/) · [Download v0.8.2](https://github.com/Lzxv/vps-upgrade-advisor/releases/latest)

**English** | [简体中文](./README.zh-CN.md) | [繁體中文](./README.zh-TW.md) | [日本語](./README.ja.md)

</div>

---

## Why VPS Upgrade Advisor?

Managing multiple Linux VPS servers shouldn't require memorizing complex shell commands, risking accidental SSH/firewall lockouts, or uploading server IPs and SSH credentials to a third-party cloud service.

**VPS Upgrade Advisor** runs 100% locally on your desktop (Windows-first, plus Linux & macOS). It inspects your servers over read-only SSH, evaluates system health & security baselines, strips sensitive fields with a local DLP guard before calling your preferred OpenAI-compatible AI model (including local Ollama), and guides you through safe upgrades, diagnostics, and SSH key migration.

## Key Features

- **Multi-Distro Read-Only Fleet Inspection**: Supports Debian, Ubuntu, Rocky Linux, AlmaLinux, CentOS, and Alpine with concurrent checks, auto-pinned alerting hosts, and renewal expiry countdowns.
- **Zero-Trust Local Encryption**:
  - Core SSH login info in SQLite (IP, port, username, auth type, private key path, host fingerprint) is encrypted at rest with a **256-bit random DEK (AES-256-GCM)** wrapped by your **master password (Argon2id)**.
  - SSH passwords, key passphrases, and LLM API keys are stored in the OS credential store (Windows Credential Manager / Linux Secret Service / macOS Keychain) or a zeroized local encrypted vault.
  - One-click **Lock Local Database** immediately wipes keys from RAM.
- **Portable Encrypted Backups (`.vpsbak`)**: Export your entire server inventory, fingerprints, managed SSH private keys, and SSH login passwords into a single **Argon2id + AES-256-GCM** encrypted archive (excluding LLM API keys) for seamless PC migration.
- **One-Click SSH Key Login Wizard + Live Verification Console**:
  - Auto-generates dedicated per-host **Ed25519** keys (or imports existing OpenSSH keys) and deploys public keys safely.
  - Built-in **publickey-only live verification terminal** lets you verify passwordless login before touching `sshd_config`.
  - **4-Layer Anti-Lockout Hardening** keeps control session #1 open, validates `sshd -t` and `sshd_config.d` overrides, verifies with an independent session #2, and auto-rolls back on any error.
- **Control-Panel Firewall Lockout Protection**: Detects **BT Panel (BaoTa), aaPanel, 1Panel, CyberPanel, Webmin, Plesk, cPanel, DirectAdmin** and warns against CLI `ufw`/`iptables` lockouts.
- **High-Risk Safety Guard & Local Audit Log**: Blocks destructive commands (`rm -rf`, split-flag `rm -r -f`, `sshd_config` edits, firewall resets, `curl | bash`, `chmod 777 /etc`, etc.) unless explicitly overridden, logging every action locally in SQLite.
- **AI Decision & One-Click Diagnostics (4 Languages)**:
  - Works with DeepSeek, OpenAI, OpenRouter, SiliconFlow, Alibaba DashScope, or **100% offline local Ollama**.
  - Runtime DLP blocks IPs, private keys, tokens, and hostnames from ever leaving your machine.
  - Both the **desktop UI and AI responses** natively support **English, Simplified Chinese (`zh-CN`), Traditional Chinese (`zh-TW`), and Japanese (`ja`)**.

## Security & Privacy Architecture

```text
+-------------------------------------------------------------------------+
|                    Local Desktop App (Tauri v2 + Rust)                  |
|                                                                         |
|  [Master Password] --Argon2id--> [256-bit Random DEK]                   |
|                                         |                               |
|                                  AES-256-GCM                            |
|                                         v                               |
|  [SQLite DB]  <--- Encrypted SSH host/port/user/key_path/fingerprint    |
|  [OS Keyring] <--- SSH passwords, key passphrases, LLM API keys         |
|  [Local SSH]  ---> Direct russh (TOFU fingerprint pinning) ---> VPS     |
|                                         |                               |
|                           Sanitizer + Runtime DLP                       |
|                   (strips IPs, keys, tokens, hostnames)                 |
|                                         v                               |
|                        [Your OpenAI-Compatible LLM / Ollama]            |
+-------------------------------------------------------------------------+
```

Read our [Security Policy](./SECURITY.md) for the full threat model and vulnerability reporting guidelines.

## Quick Start (Development)

### Prerequisites

- **Node.js** 20+ (22 recommended)
- **Rust** stable toolchain (`rustup`)
- On Linux: `libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libgtk-3-dev`
- On Windows: Microsoft C++ Build Tools + WebView2 (pre-installed on Windows 10/11)

### Run Locally

```bash
# 1. Install frontend dependencies
npm install

# 2. Run in development mode (launches Vite + Tauri desktop window)
npm run tauri dev
```

### Build & Test

```bash
# TypeScript check + production frontend bundle
npm run build

# Rust unit tests & Clippy lint
cd src-tauri
cargo test
cargo clippy --all-targets -- -D warnings

# Build native installers (.exe NSIS / .msi on Windows)
cd ..
npm run tauri build
```

## Contributing

Contributions, translations, bug reports, and security audits are warmly welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) before submitting a pull request.

## License

This project is free and open-source software licensed under the **GNU General Public License v3.0 (GPL-3.0-only)**. See [LICENSE](./LICENSE) for the full license text.
