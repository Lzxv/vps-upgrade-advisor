<div align="center">

# VPS スマート運用・更新アドバイザー (VPS Upgrade Advisor)

**ローカル完結・完全暗号化のマルチ VPS Linux 点検・SSH 鍵強化・AI アップデート判断デスクトップアプリ**

[![Website](https://img.shields.io/badge/Website-aivps.idu5.com-2563EB?style=flat)](https://aivps.idu5.com/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React + TypeScript](https://img.shields.io/badge/React-18%20%2B%20TS-61DAFB?logo=react&logoColor=black)](https://react.dev)

[公式サイト](https://aivps.idu5.com/) · [最新版をダウンロード (v0.8.2)](https://github.com/Lzxv/vps-upgrade-advisor/releases/latest)

[English](./README.md) | [简体中文](./README.zh-CN.md) | [繁體中文](./README.zh-TW.md) | **日本語**

</div>

---

## 概要

**VPS Upgrade Advisor** は **Tauri v2 + Rust + React** で構築された、ローカルファーストのマルチ VPS 運用デスクトップアプリです（Windows ファースト、Linux / macOS 対応）。

サーバーの IP アドレスや SSH パスワード・秘密鍵を外部サーバーへ送信することは一切ありません。読み取り専用 SSH で各サーバーの状態とセキュリティベースラインを収集し、ローカルの **マスキング + 実行時 DLP 検査** を通過させた匿名サマリーのみを任意の OpenAI 互換 API（またはローカル **Ollama**）に送信して、安全な更新判断や障害原因の解説を受け取れます。

## 主な機能

- **マルチディストロ読み取り専用点検**: Debian / Ubuntu / Rocky / Alma / CentOS / Alpine 対応。並列点検、要注意ホスト自動先頭固定、契約期限カウントダウン。
- **ローカル完全暗号化**: SQLite 内の SSH 接続情報（IP・ポート・ユーザー名・秘密鍵パス・ホスト鍵指紋）は **256-bit ランダム鍵 (AES-256-GCM)** で暗号化し、**マスターパスワード (Argon2id)** で保護。ワンクリックロックでメモリ鍵を即時消去。
- **暗号化バックアップ (`.vpsbak`)**: サーバー一覧・ホスト指紋・管理 SSH 秘密鍵・SSH ログインパスワードを **Argon2id + AES-256-GCM** で一括暗号化出力（AI API Key は除外）。
- **ワンクリック SSH 鍵ログイン設定 & 独立検証ウィンドウ**: ホストごとの **Ed25519** 鍵を自動生成・配備し、パスワードへフォールバックしない独立 `publickey` 検証コンソールと **4重ロックアウト防止（自動ロールバック）** で安全にパスワード認証を無効化可能。
- **管理パネル向けファイアウォール閉め出し防止警告**: **宝塔 (BT) / aaPanel / 1Panel / CyberPanel / Webmin / Plesk / cPanel / DirectAdmin** を自動検出し、CLI での誤った `ufw` / `iptables` 操作による SSH ロックアウトを防止。
- **高リスクコマンド安全ガード & ローカル監査ログ**: `rm -rf`（フラグ分割バイパス含む）、`sshd_config` 編集、ファイアウォール初期化、`curl | bash` 等を検知・遮断し SQLite へ記録。
- **4言語完全対応（UI & AI 出力同期）**: **日本語・English・简体中文・繁體中文** をワンクリック切替。UI だけでなく AI の提案や解説も同じ言語で出力されます。

## 開発・ビルド手順

```bash
npm install
npm run tauri dev
npm run build
cd src-tauri && cargo test && cargo clippy --all-targets -- -D warnings
```

## ライセンス

本プロジェクトは **GNU General Public License v3.0 (GPL-3.0-only)** の下で公開されています。詳細は [LICENSE](./LICENSE) をご覧ください。
