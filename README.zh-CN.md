<div align="center">

# VPS 智能运维决策面板 (VPS Upgrade Advisor)

**本地优先、全链路加密的多 VPS 智能巡检、一键 SSH 密钥加固与 AI 升级决策桌面工具**

[![Website](https://img.shields.io/badge/Website-aivps.idu5.com-2563EB?style=flat)](https://aivps.idu5.com/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](./LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![Rust](https://img.shields.io/badge/Rust-2021-orange?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![React + TypeScript](https://img.shields.io/badge/React-18%20%2B%20TS-61DAFB?logo=react&logoColor=black)](https://react.dev)

[项目主页](https://aivps.idu5.com/) · [下载最新版 (v0.8.2)](https://github.com/Lzxv/vps-upgrade-advisor/releases/latest)

[English](./README.md) | **简体中文** | [繁體中文](./README.zh-TW.md) | [日本語](./README.ja.md)

</div>

---

## 项目简介

**VPS 智能运维决策面板** 是一款基于 **Tauri v2 + Rust + React** 构建的本地桌面端多 VPS 运维工具（Windows 优先，同时支持 Linux 与 macOS）。

程序完全在您的本机运行，不依赖任何第三方云端中转服务器：通过只读 SSH 自动采集多发行版系统与安全基线，在本地经严格 **脱敏与运行时 DLP 校验** 后，再交给您自行配置的 OpenAI 兼容大模型（或本机离线 **Ollama**）生成通俗易懂的升级建议与排障方案。

## 核心特性

- **多发行版只读巡检**：原生支持 Debian / Ubuntu / Rocky / Alma / CentOS / Alpine，支持多机并发巡检、异常主机自动置顶、VPS 费用与到期倒计时台账。
- **本机随机密钥全链路加密**：
  - SQLite 中的核心 SSH 登录信息（IP、端口、用户名、认证方式、私钥路径、主机指纹）全程采用 **256 位随机密钥 (AES-256-GCM)** 密文落盘，并由您的**主密码 (Argon2id)** 封装保护。
  - SSH 密码、私钥口令与大模型 API Key 存入操作系统凭据管理器（Windows 凭据管理器 / Linux Secret Service / macOS Keychain）或零残留本地加密保险库。
  - 支持侧边栏一键**锁定本地数据库**，立即擦除内存密钥。
- **整包加密备份与换机迁移 (`.vpsbak`)**：一键导出 **Argon2id + AES-256-GCM** 加密备份，自动打包已托管的 SSH 私钥与 SSH 登录密码（不含大模型 API Key），换电脑导入即可无缝恢复。
- **一键 SSH 密钥登录向导 + 独立实测验证窗口**：
  - 自动按主机生成独立 **Ed25519** 密钥（或复用已有 OpenSSH 私钥），先部署公钥并实测连通后再切换本地配置。
  - 内置**仅公钥认证 (`auth=publickey`) 独立 SSH 登录验证终端**，关闭密码登录前可亲眼实测命令并复制 PowerShell/CMD 测试指令。
  - **四重零锁机防线**：保持第 1 条控制会话不断开，自动备份 `/etc/ssh/sshd_config`、兼容云商 `sshd_config.d` 覆盖、`sshd -t` 校验并用第 2 条全新独立会话复测，任何异常秒级自动回滚。
- **管理面板防火墙防锁机提醒**：自动识别 **宝塔面板 / aaPanel / 1Panel / CyberPanel / Webmin / Plesk / cPanel / DirectAdmin**，防止在面板机器上误操作 `ufw` / `iptables` 导致 SSH 锁机。
- **高危安全卫士 & 本地审计日志**：实时拦截 `rm -rf`（含拆参绕过 `rm -r -f`）、修改 `sshd_config`、重置防火墙、`curl | bash`、`chmod 777 /etc` 等高危指令，所有执行与拦截记录保存在本地 SQLite。
- **四语言原生支持（UI + AI 同步切换）**：全面支持 **简体中文、English、繁體中文、日本語**，界面文字、安全规则提示与大模型输出语言自动保持一致。

## 本地开发与构建

### 环境依赖

- **Node.js** 20+（推荐 22）
- **Rust** stable 工具链
- Windows：Microsoft C++ Build Tools + WebView2（Windows 10/11 已自带）
- Linux：`libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf libgtk-3-dev`

### 常用命令

```bash
# 安装前端依赖
npm install

# 启动本地开发模式
npm run tauri dev

# 前端类型检查与构建
npm run build

# 运行 Rust 单元测试与 Clippy 静态检查
cd src-tauri && cargo test && cargo clippy --all-targets -- -D warnings

# 打包桌面端安装包（Windows 生成 NSIS .exe 与 .msi）
cd .. && npm run tauri build
```

## 安全与贡献

- 安全架构与漏洞披露请参阅 [SECURITY.md](./SECURITY.md)
- 欢迎提交 Issue、翻译完善与 PR，请参阅 [CONTRIBUTING.md](./CONTRIBUTING.md)
- 版本更新历史请参阅 [CHANGELOG.md](./CHANGELOG.md)

## 开源协议

本项目基于 **GNU General Public License v3.0 (GPL-3.0-only)** 开源，详见 [LICENSE](./LICENSE)。
