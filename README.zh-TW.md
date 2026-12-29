<div align="center">

# VPS 智慧維運決策面板 (VPS Upgrade Advisor)

**本機優先、全鏈路加密的多 VPS 智慧巡檢、一鍵 SSH 金鑰加固與 AI 升級決策桌面工具**

[![Website](https://img.shields.io/badge/Website-aivps.idu5.com-2563EB?style=flat)](https://aivps.idu5.com/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React + TypeScript](https://img.shields.io/badge/React-18%20%2B%20TS-61DAFB?logo=react&logoColor=black)](https://react.dev)

[專案首頁](https://aivps.idu5.com/) · [下載最新版 (v0.8.2)](https://github.com/Lzxv/vps-upgrade-advisor/releases/latest)

[English](./README.md) | [简体中文](./README.zh-CN.md) | **繁體中文** | [日本語](./README.ja.md)

</div>

---

## 專案簡介

**VPS 智慧維運決策面板** 是一款基於 **Tauri v2 + Rust + React** 打造的本機桌面端多 VPS 維運工具（Windows 優先，同時支援 Linux 與 macOS）。

所有連線與加密運算皆在您的本機執行，絕不上傳伺服器 IP、SSH 密碼或私鑰至任何第三方伺服器。透過唯讀 SSH 收集系統與安全基線，在本機完成**去敏與執行期 DLP 驗證**後，交由您自訂的 OpenAI 相容模型（或本機離線 **Ollama**）產生清楚易懂的升級建議與排障方案。

## 核心特色

- **多發行版唯讀巡檢**：支援 Debian / Ubuntu / Rocky / Alma / CentOS / Alpine，多機並發巡檢、異常主機自動置頂、到期倒數與費用備忘。
- **本機隨機金鑰全鏈路加密**：SQLite 核心 SSH 登入欄位全程採用 **256 位元隨機金鑰 (AES-256-GCM)** 加密，並以您的**主密碼 (Argon2id)** 封裝保護；支援一鍵鎖定立即抹除記憶體金鑰。
- **加密備份與跨機遷移 (`.vpsbak`)**：使用 **Argon2id + AES-256-GCM** 整包加密匯出伺服器清單、主機指紋、託管 SSH 私鑰與 SSH 登入密碼（不含 AI API Key）。
- **一鍵 SSH 金鑰登入精靈 + 獨立驗證視窗**：自動產生每機獨立 **Ed25519** 金鑰，提供獨立 `publickey` 登入驗證終端，並具備**四重零鎖機自動回滾**機制以安全關閉密碼登入。
- **管理面板防火牆防鎖機提醒**：自動偵測 **寶塔面板 / aaPanel / 1Panel / CyberPanel / Webmin / Plesk / cPanel / DirectAdmin**，避免命令列誤操作防火牆鎖死 SSH。
- **高危安全衛士 & 本機稽核日誌**：攔截 `rm -rf`、修改 `sshd_config`、防火牆重設、`curl | bash` 等高危指令，完整紀錄儲存於本機 SQLite。
- **四語言原生支援（UI + AI 同步切換）**：完整支援 **繁體中文、简体中文、English、日本語**，介面與 AI 回覆語言自動同步。

## 本機開發與建置

```bash
npm install
npm run tauri dev
npm run build
cd src-tauri && cargo test && cargo clippy --all-targets -- -D warnings
```

## 授權條款

本專案採用 **GNU General Public License v3.0 (GPL-3.0-only)** 開源授權，詳見 [LICENSE](./LICENSE)。
