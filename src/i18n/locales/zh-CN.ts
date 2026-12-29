export const zhCN = {
  // Brand & App Shell
  "app.title": "VPS 智能运维决策面板",
  "app.brandShort": "VPS 运维决策面板",
  "app.subtitle": "Linux 多发行版 · v0.8.2",
  "app.initLoading": "正在初始化本地安全环境...",
  "app.nav.overview": "服务器总览",
  "app.nav.audit": "执行与拦截审计",
  "app.nav.settings": "大模型与安全设置",
  "app.lockButton": "锁定本地数据库",
  "app.sidebarPrivacyNote":
    "SSH 登录信息已使用随机密钥本地加密，敏感信息绝不上传大模型。",
  "app.migrationBanner":
    "安全升级迁移完成：已自动将 {count} 台历史服务器的 SSH 登录信息转为 256 位随机密钥 AES-256-GCM 密文存储，并清理了本地数据库旧明文痕迹。",

  // Common Actions & Labels
  "common.cancel": "取消",
  "common.close": "关闭",
  "common.gotIt": "知道了",
  "common.refresh": "刷新",
  "common.copy": "复制",
  "common.copied": "已复制",
  "common.copyCommand": "复制命令",
  "common.clear": "清空",
  "common.show": "显示",
  "common.hide": "隐藏",
  "common.browse": "浏览选择",
  "common.browseShort": "浏览...",
  "common.unknown": "未知",
  "common.noOutput": "(无输出)",
  "common.noStdout": "(无标准输出)",
  "common.language": "界面与 AI 语言",

  // Unlock / Master Password Gate
  "unlock.firstSetupTitle": "设置本地数据库主密码",
  "unlock.unlockTitle": "解锁本地加密数据库",
  "unlock.subtitle": "VPS 运维决策面板 · 随机密钥 AES-256-GCM 加密保护",
  "unlock.firstSetupDesc":
    "首次启用加密存储：系统将生成一把 256 位随机密钥用于加密 SQLite 中的 SSH 登录信息（IP、端口、用户名、私钥路径与指纹），并用您的主密码（Argon2id）封装保护。",
  "unlock.upgradeFallbackDesc":
    "检测到本机已存在加密保险库，请输入原主密码以解锁并自动升级 SQLite SSH 登录信息加密。",
  "unlock.regularDesc":
    "每次启动均需输入主密码解封本机随机密钥；关闭或锁定后密钥将立即从内存中擦除。",
  "unlock.legacyTitle": "检测到历史版本的服务器数据",
  "unlock.legacyDesc":
    "设置主密码后，程序会自动把已有服务器的 SSH 登录信息迁移为加密存储并清理磁盘明文痕迹，所有服务器与审计记录完整保留。",
  "unlock.passwordLabelSetup": "设置主密码（至少 6 位，请牢记）",
  "unlock.passwordLabel": "主密码",
  "unlock.passwordPlaceholderSetup": "请输入至少 6 位本地主密码",
  "unlock.passwordPlaceholder": "请输入本地主密码",
  "unlock.confirmLabel": "确认主密码",
  "unlock.confirmPlaceholder": "请再次输入主密码",
  "unlock.hidePassword": "隐藏密码",
  "unlock.showPassword": "显示密码",
  "unlock.errTooShort": "主密码长度至少需要 6 位，请重新输入",
  "unlock.errMismatch": "两次输入的主密码不一致，请核对",
  "unlock.submittingSetup": "正在初始化随机密钥并加密...",
  "unlock.submittingUnlock": "正在验证并解锁...",
  "unlock.submitSetup": "启用加密并进入",
  "unlock.submitUnlock": "解锁进入",
  "unlock.footerNote":
    "主密码仅用于本地解封密钥，绝不上传网络；如遗忘主密码将无法恢复已加密的本地数据库，请妥善保管（建议定期导出加密备份）。",

  // Server Status & Decision Badges
  "status.online": "在线",
  "status.unknown": "待巡检",
  "status.needs_credentials": "待补充凭据",
  "status.needs_fingerprint": "需确认指纹",
  "status.fingerprint_changed": "指纹变更已阻断",
  "status.auth_failed": "密码/认证错误",
  "status.port_unreachable": "端口不通",

  "decision.upgrade_now": "可安心升级",
  "decision.security_only": "仅装安全补丁",
  "decision.snapshot_first": "先拍快照",
  "decision.hold": "建议暂缓",

  "decisionTitle.upgrade_now": "现在可以安心升级",
  "decisionTitle.security_only": "建议只装安全补丁",
  "decisionTitle.snapshot_first": "请先拍快照再升级",
  "decisionTitle.hold": "暂时不要直接升级",

  "decisionBadge.upgrade_now": "建议立即升级",
  "decisionBadge.security_only": "仅安全更新",
  "decisionBadge.snapshot_first": "先备份快照",
  "decisionBadge.hold": "建议暂缓",

  "risk.low": "低风险",
  "risk.medium": "中等风险",
  "risk.high": "高风险",

  "followup.status.normal": "输出正常",
  "followup.status.attention": "需要关注",
  "followup.status.action_needed": "建议进一步处理",

  "diag.status.normal": "状态正常",
  "diag.status.attention": "需要关注",
  "diag.status.action_needed": "建议处理",

  // Control Panels
  "panel.bt_panel": "宝塔面板",
  "panel.aapanel": "aaPanel",
  "panel.1panel": "1Panel",
  "panel.cyberpanel": "CyberPanel",
  "panel.webmin": "Webmin",
  "panel.plesk": "Plesk",
  "panel.cpanel": "cPanel",
  "panel.directadmin": "DirectAdmin",

  // Safety Guard Rule Codes
  "guard.rm_force_recursive":
    "检测到强制递归删除命令 (rm -rf / --no-preserve-root)，可能导致系统或业务数据不可逆丢失",
  "guard.find_delete_system":
    "检测到对根目录或系统关键路径执行 find -delete 批量删除，极易破坏系统",
  "guard.sshd_config_edit":
    "检测到修改 SSH 配置，配置失误可能导致无法再次远程登录服务器",
  "guard.system_auth_file":
    "检测到修改系统账号密码、sudoers 或分区挂载表，可能导致服务器锁死无法提权或启动",
  "guard.firewall_lockout":
    "检测到启用、修改或重置防火墙规则/服务，若未先放行当前 SSH 端口或服务器装有宝塔/1Panel 等管理面板，可能导致 SSH 连接被立即拦截锁死",
  "guard.disk_format": "检测到低层磁盘格式化或覆写命令，极易破坏系统分区",
  "guard.pipe_to_shell":
    "检测到网络下载或 Base64 解码后直接管道执行脚本，存在严重安全风险",
  "guard.chmod_777_system":
    "检测到对根目录或系统关键目录赋予 777 权限，会彻底破坏系统安全与 SSH 登录权限",
  "guard.chown_recursive_system":
    "检测到递归修改系统核心目录属主 (chown -R)，会导致 sudo 与 SSH 等关键服务失效",
  "guard.crontab_clear":
    "检测到清空定时任务命令 (crontab -r)，会不可逆删除当前用户全部计划任务",
  "guard.poweroff_shutdown":
    "检测到关机命令，执行后服务器将彻底离线，需通过云厂商控制台重启",
  "guard.fork_bomb": "检测到 Fork 炸弹模式，会导致服务器资源耗尽死机",
  "guard.rm_split_flags":
    "检测到递归强制或系统目录删除命令 (rm -r -f / 系统路径)，可能导致数据不可逆丢失",
  "guard.reboot_system": "该命令会重启服务器，期间业务将短暂中断",
  "guard.major_dist_upgrade":
    "该命令属于大版本或依赖变更升级，建议先在云厂商后台创建快照",

  // Local Risk Flags
  "flag.disk_critically_low": "根目录磁盘空间极低（<2GB 或使用率 ≥90%）",
  "flag.disk_low": "根目录磁盘空间偏紧",
  "flag.memory_critically_low": "可用内存偏低（<256MB）",
  "flag.os_eol_or_near_eol": "系统版本已接近或超过官方维护期（EOL）",
  "flag.reboot_pending": "系统存在待重启标记",
  "flag.has_security_updates": "存在待安装的安全更新",

  // Security Baseline Warnings
  "warning.control_panel_firewall_caution":
    "检测到服务器管理面板，防火墙规则可能由面板接管：请仅在面板「安全 / 防火墙」或云厂商安全组中放行端口，切勿直接在命令行开启 ufw 或修改 iptables 以免锁机",
  "warning.panel_managed_firewall_check":
    "未检出系统命令行防火墙活动规则，但已检测到管理面板，请前往面板后台「安全 / 防火墙」及云厂商安全组核对端口放行状态",
  "warning.firewall_permission_unknown":
    "当前非 root 账号无免密 sudo 权限，无法读取底层防火墙状态，请确认云厂商安全组或用管理员权限复核",
  "warning.firewall_inactive":
    "未检测到运行中的防火墙（ufw / firewalld / nftables / iptables），建议确认云厂商安全组策略，或在确保放行当前 SSH 端口后再谨慎配置防火墙",
  "warning.fail2ban_inactive":
    "未启用 Fail2ban 防暴力破解，公网 SSH 容易被脚本扫描试密码",
  "warning.ssh_root_password_enabled":
    "允许 root 直接用密码登录 SSH，建议尽快改用强密码或私钥登录",
  "warning.ssh_password_auth_enabled":
    "SSH 允许密码登录，建议确保密码足够复杂或改用密钥",
  "warning.ssh_default_port_22":
    "SSH 使用默认 22 端口（较容易被自动化扫描）",
  "warning.database_port_publicly_exposed":
    "检测到数据库端口（3306/5432/6379/27017）疑似对公网开放，强烈建议收口为仅本机访问",

  // Overview Page
  "overview.title": "服务器总览",
  "overview.subtitle":
    "支持 Debian / Ubuntu / Rocky / Alma / CentOS / Alpine 多机巡检、安全体检与一键排障",
  "overview.btnImport": "导入",
  "overview.btnImportTitle":
    "导入加密备份 (.vpsbak)，亦兼容旧版 JSON / CSV 表格导入（自动兼容 Excel UTF-8 / GBK 编码）",
  "overview.btnExport": "导出加密备份",
  "overview.btnExportTitle":
    "使用随机高强度密钥或自定义密码，导出 AES-256-GCM 加密备份 (.vpsbak)",
  "overview.btnInspectAll": "全部巡检",
  "overview.btnInspectingProgress": "并发巡检 ({done}/{total})",
  "overview.btnAddServer": "添加服务器",
  "overview.summary.online": "在线 / 托管总数",
  "overview.summary.onlineUnit": "/ {total} 台",
  "overview.summary.alerts": "异常告警主机",
  "overview.summary.alertsUnit": "台（自动置顶）",
  "overview.summary.security": "待处理安全补丁",
  "overview.summary.securityUnit": "个",
  "overview.summary.expiring": "30天内即将到期",
  "overview.summary.expiringUnit": "台",
  "overview.sortCurrent": "当前排序：",
  "overview.sortUrgency": "异常与紧急主机优先置顶",
  "overview.sortAdded": "按添加先后顺序",
  "overview.sortSwitchToAdded": "切换为添加顺序",
  "overview.sortSwitchToUrgency": "切换为异常优先",
  "overview.emptyTitle": "还没有添加任何 VPS",
  "overview.emptyDesc":
    "点击右上角「添加服务器」（只需 4 项必填）或「导入」已有备份即可开始体检。",
  "overview.emptyAction": "添加第一台服务器",
  "overview.card.console": "控制台",
  "overview.card.authKey": "私钥登录",
  "overview.card.authPassword": "密码登录",
  "overview.card.expiredDays": "已过期 {days} 天",
  "overview.card.expiresToday": "今日到期",
  "overview.card.expiresIn": "剩 {days} 天到期（{date}）",
  "overview.card.securityScore": "安全分 {score}",
  "overview.card.panelBadge": "面板：{panels}",
  "overview.card.panelTooltip":
    "检测到管理面板，请仅在面板后台或云安全组中管理防火墙端口，切勿用命令行直接开启 ufw",
  "overview.card.os": "系统",
  "overview.card.updates": "更新 / 安全",
  "overview.card.diskFree": "剩余磁盘",
  "overview.card.missingKeyHint":
    "本机未找到该服务器的私钥文件（或需补充私钥口令），点击下方「补充私钥」选择后即可恢复巡检。",
  "overview.card.missingPasswordHint":
    "从备份导入后尚未配置登录密码，点击下方「补充密码」填写后即可开始只读巡检。",
  "overview.card.notInspectedHint":
    "尚未执行只读体检，点击下方「只读巡检」获取系统与安全状态。",
  "overview.card.edit": "编辑",
  "overview.card.switchToKey": "一键换密钥",
  "overview.card.disablePassword": "关密码登录",
  "overview.card.keySecurity": "密钥安全",
  "overview.card.switchToKeyTitle":
    "一键生成或部署 SSH 私钥并验证连接，支持随后安全关闭密码登录",
  "overview.card.manageKeyTitle":
    "管理 SSH 密钥、打开私钥登录验证窗口或关闭密码登录",
  "overview.card.delete": "移除",
  "overview.card.fillKey": "补充私钥",
  "overview.card.fillPassword": "补充密码",
  "overview.card.inspecting": "巡检中...",
  "overview.card.inspect": "只读巡检",
  "overview.card.viewAdvice": "查看建议",
  "overview.missingKeysTitle":
    "⚠️ 备份导出提醒：有 {count} 台主机的本地私钥文件或 SSH 密码缺失/无法读取，未能打入刚才的 .vpsbak 文件",
  "overview.missingKeysDesc":
    "涉及主机：{labels}。建议先点击对应卡片「编辑」检查私钥路径或重新录入 SSH 密码，或通过旧的加密备份恢复凭据后再重新导出。",
  "overview.importErrorsTitle": "导入跳过的无效记录明细（共 {count} 条）：",
  "overview.importErrorsMore": "……其余 {count} 条已省略",
  "overview.toast.loadFailed": "读取服务器列表失败：{error}",
  "overview.toast.savedOnline": "「{label}」已保存并探活成功！",
  "overview.toast.updatedOnline": "「{label}」已更新并探活成功！",
  "overview.toast.savedProbeError": "已保存「{label}」，但{message}",
  "overview.toast.updatedProbeError": "已更新「{label}」，但{message}",
  "overview.toast.fpConfirmed": "「{label}」指纹已确认，服务器在线",
  "overview.toast.fpFailed": "指纹确认失败：{error}",
  "overview.toast.fillCredFirst": "请先补充「{label}」的登录凭据后再开始巡检",
  "overview.toast.inspectDone": "「{label}」只读巡检完成",
  "overview.toast.inspectFailed": "巡检失败：{error}",
  "overview.toast.allMissingCreds":
    "当前服务器均处于「待补充凭据」状态，请先点击卡片上的「补充密码 / 补充私钥」填写登录凭据",
  "overview.toast.batchSkippedCreds": "另有 {count} 台待补充凭据已跳过",
  "overview.toast.batchNeedsFp":
    "{count} 台需确认主机指纹（请单独点击卡片「只读巡检」核对）",
  "overview.toast.batchDoneWithExtras":
    "已完成 {count} 台并发巡检（{extras}），异常主机已自动置顶",
  "overview.toast.batchDone":
    "全部 {count} 台服务器并发只读巡检完成，异常主机已自动置顶",
  "overview.toast.openDrawerFailed": "打开决策抽屉失败：{error}",
  "overview.toast.openUrlFailed": "打开控制台链接失败：{error}",
  "overview.confirmDelete": "确定要移除服务器「{label}」及其本地记录吗？",
  "overview.toast.deleted": "已移除「{label}」",
  "overview.toast.deleteFailed": "删除失败：{error}",
  "overview.toast.importAdded": "新增 {count} 台",
  "overview.toast.importRecovered": "就地恢复 {count} 台已有主机凭据",
  "overview.toast.importRestoredKeys": "共还原 {count} 份 SSH 私钥",
  "overview.toast.importRestoredPasswords": "共还原 {count} 份 SSH 密码",
  "overview.toast.importDuplicates": "跳过已存在 {count} 台",
  "overview.toast.importInvalid": "格式无效 {count} 台",
  "overview.toast.importNeedsCreds":
    "（另有 {count} 台标记为「待补充凭据」，点击卡片即可补录）",
  "overview.toast.importSummary": "导入完成：{parts}{suffix}",
  "overview.toast.importEmpty": "所选文件中没有可导入的服务器记录",
  "overview.toast.importCorruptBak":
    "所选 .vpsbak 文件格式损坏或不是有效的加密备份",
  "overview.toast.importFailed": "导入失败：{error}",
  "overview.toast.reinspectWithScore":
    "已用新私钥完成只读巡检，最新安全评分：{score} / 100",
  "overview.toast.reinspectNoScore": "已用新私钥完成只读巡检，体检状态已刷新",
  "overview.toast.exportBundledKeys": "已打包 {count} 份 SSH 私钥",
  "overview.toast.exportBundledPasswords": "已打包 {count} 份 SSH 密码",
  "overview.toast.exportNoKeys": "未含 SSH 凭据",
  "overview.toast.exportSuccessMissing":
    "已导出加密备份至 {path}（共 {total} 台，{keySummary}，另有 {missing} 台本地凭据缺失，详见上方黄色提醒）",
  "overview.toast.exportSuccess":
    "已导出加密备份至 {path}（共 {total} 台，{keySummary}，Argon2id + AES-256-GCM 整包加密，请妥善保存备份密钥）",

  // Audit Page
  "audit.title": "执行与拦截审计",
  "audit.subtitle":
    "记录每一次命令执行结果、高危拦截与人工强制解锁记录，全部保存在本机 SQLite",
  "audit.btnExport": "导出加密备份 (.vpsbak)",
  "audit.loadFailed": "加载审计日志失败：{error}",
  "audit.emptyTitle": "暂无执行记录",
  "audit.emptyDesc":
    "在决策抽屉中确认执行命令或触发高危拦截后，记录会出现在这里。",
  "audit.removedServer": "已移除服务器",
  "audit.badgeBlocked": "高危拦截",
  "audit.badgeSuccess": "成功 (0)",
  "audit.badgeExitCode": "退出码 {code}",
  "audit.badgeForceUnlocked": "高危规则 · 人工强制解锁执行",
  "audit.exportMissing":
    "已导出加密备份至 {path}（共 {total} 台，{keySummary}）。⚠️ 注意：以下主机在本机缺少私钥文件或 SSH 密码，未能打入备份：{labels}",
  "audit.exportSuccess":
    "已导出加密备份至 {path}（共 {total} 台，{keySummary}，Argon2id + AES-256-GCM 整包加密，不含大模型 API Key）",

  // Settings Page
  "settings.title": "大模型与安全设置",
  "settings.subtitle":
    "支持任意 OpenAI 兼容接口，点击下方常用服务商预设可一键自动填表",
  "settings.languageTitle": "界面与 AI 输出语言",
  "settings.languageDesc":
    "切换后将立即更新整个桌面端界面，并让 AI 升级建议、命令解读与一键排障分析使用相同语言回复。",
  "settings.presetsLabel": "常用服务商一键预设（免手填 URL）：",
  "settings.presetRecommended": "推荐",
  "settings.presetLocalOllama": "本地 Ollama",
  "settings.presetSiliconFlow": "硅基流动 SiliconFlow",
  "settings.presetDashScope": "阿里云百炼 (千问)",
  "settings.presetAppliedLocal":
    "已一键填入「{name}」本机地址与推荐模型（本机 Ollama 无需填写 API Key，可直接点「测试连接」并保存）",
  "settings.presetAppliedRemote":
    "已一键填入「{name}」接口地址与推荐模型，粘贴 API Key 后可先点「测试连接」再保存",
  "settings.baseUrlLabel": "API 地址（Base URL）",
  "settings.baseUrlPlaceholder":
    "例如：https://api.deepseek.com/v1 或 https://api.openai.com/v1",
  "settings.modelLabel": "模型名称（Model）",
  "settings.modelPlaceholder": "例如：deepseek-chat、gpt-4o-mini",
  "settings.apiKeyLabel": "API Key",
  "settings.apiKeyLocalOptional": "（本机可留空）",
  "settings.apiKeySavedHint": "已加密保存（留空则保持不变）",
  "settings.apiKeyPlaceholderLocal": "本地 Ollama 无需填写 API Key（留空即可）",
  "settings.apiKeyPlaceholderSaved": "••••••••（如需更换请重新输入）",
  "settings.btnSave": "保存设置",
  "settings.btnTest": "测试连接",
  "settings.savedMsg": "大模型设置已保存（API Key 已加密存储）",
  "settings.loadFailed": "读取大模型设置失败：{error}",
  "settings.securityTitle": "本地加密与隐私状态",
  "settings.btnLockNow": "立即锁定数据库（擦除内存密钥）",
  "settings.dbEncryptionLabel": "SQLite SSH 登录信息加密",
  "settings.dbEncryptionValue":
    "已启用（256 位随机密钥 DEK + 主密码 Argon2id 信封 + AES-256-GCM）",
  "settings.credBackendLabel": "SSH 密码 / API Key 凭据后端",
  "settings.credBackendKeyring":
    "系统凭据管理器（Windows 凭据管理器 / Linux Secret Service）",
  "settings.credBackendVault":
    "本地加密保险库（Argon2id + AES-256-GCM 原子落盘 + Zeroize）",
  "settings.dataDirLabel": "本地数据目录（加密 SQLite 与审计日志）",
  "settings.btnOpenDir": "打开目录",
  "settings.sshKeysDirLabel": "本地 SSH 托管密钥目录（Ed25519 私钥）",
  "settings.btnOpenKeysDir": "打开密钥目录",
  "settings.privacyRedline":
    "隐私与落盘红线：SQLite 中的核心 SSH 登录信息（IP、端口、用户名、认证方式、私钥路径、主机指纹）全程密文落盘；导出 .vpsbak 使用 Argon2id + AES-256-GCM 整包加密并自动打包已托管的 SSH 私钥与 SSH 登录密码（不含大模型 API Key）；所有敏感字段及原始日志经运行时 DLP 校验，绝不随大模型请求出网。",
  "settings.changePwTitle": "修改本地数据库主密码",
  "settings.changePwDesc":
    "仅使用新主密码重新封装 256 位随机密钥信封，无需重建或重新导入已有服务器",
  "settings.currentPwLabel": "当前主密码",
  "settings.currentPwPlaceholder": "输入当前主密码",
  "settings.newPwLabel": "新主密码（≥ 6 位）",
  "settings.newPwPlaceholder": "输入新主密码",
  "settings.confirmNewPwLabel": "确认新主密码",
  "settings.confirmNewPwPlaceholder": "再次输入新主密码",
  "settings.errCurrentPwEmpty": "请输入当前主密码",
  "settings.errNewPwShort": "新主密码长度至少需要 6 位",
  "settings.errNewPwMismatch": "两次输入的新主密码不一致",
  "settings.btnUpdatingPw": "正在更新主密码...",
  "settings.btnUpdatePw": "更新主密码",

  // Add / Edit Server Modal
  "serverModal.titleMissingKey": "补充导入服务器私钥",
  "serverModal.titleMissingPw": "补充导入服务器密码",
  "serverModal.titleEdit": "编辑服务器",
  "serverModal.titleAdd": "添加服务器",
  "serverModal.descMissingKey":
    "本机未找到该主机的私钥文件，请选择本地私钥路径（或重新导入含私钥的 .vpsbak 备份）",
  "serverModal.descMissingPw":
    "该主机缺少本地 SSH 登录密码（如来自 CSV/JSON 或旧版备份），补充后将立即加密保存并探活",
  "serverModal.descEdit": "修改连接参数、凭据或资产备忘（密码留空则保持不变）",
  "serverModal.descAdd": "只需填写 4 项必填信息，密码仅加密保存在本机",
  "serverModal.bannerMissingKey":
    "该服务器使用私钥登录，但当前电脑上未找到对应私钥文件。请在下方「高级选项」重新选择本地私钥文件，或直接在首页重新导入含私钥的 .vpsbak 加密备份即可自动修复。",
  "serverModal.bannerMissingPw":
    "该服务器由备份导入，尚未配置登录凭据。请在下方输入 SSH 密码（或切换为私钥文件）即可恢复巡检。",
  "serverModal.labelName": "1. 服务器备注名",
  "serverModal.placeholderName": "例如：日本1号、新加坡博客机",
  "serverModal.labelHost": "2. IP 地址",
  "serverModal.placeholderHost": "例如：203.0.113.10",
  "serverModal.labelPort": "3. 端口",
  "serverModal.labelUsername": "用户名",
  "serverModal.labelPassword": "4. SSH 密码",
  "serverModal.labelPassphrase": "4. 私钥口令（选填）",
  "serverModal.placeholderSwitchPw": "切换为密码登录，请输入 SSH 密码",
  "serverModal.placeholderMissingPw": "请补充该服务器的 SSH 登录密码",
  "serverModal.placeholderClearPassphrase": "保存后将清除已存私钥口令",
  "serverModal.placeholderKeepUnchanged": "留空则保持原凭据不变",
  "serverModal.placeholderEnterPw": "输入登录密码",
  "serverModal.placeholderOptionalPassphrase": "若私钥无口令可留空",
  "serverModal.clearPassphraseCheckbox":
    "清除已保存的私钥口令（改用无口令私钥）",
  "serverModal.advancedToggle": "资产备忘与高级选项（到期提醒 / 价格 / 私钥登录）",
  "serverModal.labelRegion": "地区 / 机房标签",
  "serverModal.placeholderRegion": "例如：日本东京",
  "serverModal.labelPrice": "月付 / 年付价格",
  "serverModal.placeholderPrice": "例如：$5/月 或 ¥199/年",
  "serverModal.labelExpires": "到期日期（自动倒计时提醒）",
  "serverModal.labelProviderUrl": "云厂商控制台链接",
  "serverModal.authPasswordRadio": "密码登录（推荐新手）",
  "serverModal.authKeyRadio": "私钥文件登录",
  "serverModal.labelKeyPath":
    "本地私钥路径（支持一键浏览选择或粘贴 Windows 资源管理器路径）",
  "serverModal.placeholderKeyPath": "例如：C:\\Users\\你的用户名\\.ssh\\id_ed25519",
  "serverModal.privacyNote":
    "提交后会自动执行一次只读探活；IP、密码、价格与到期日仅保存在本机，绝不上传大模型。",
  "serverModal.submitting": "正在保存并探活...",
  "serverModal.submitEdit": "保存修改并探活",
  "serverModal.submitAdd": "保存并探活",
  "serverModal.errPickFile": "打开文件选择框失败：{error}",
  "serverModal.errEmptyLabel": "请填写服务器备注名，例如：日本1号",
  "serverModal.errInvalidIp": "请输入合法的 IPv4 或 IPv6 地址",
  "serverModal.errInvalidPort": "端口必须在 1 到 65535 之间",
  "serverModal.errSwitchPwRequired": "切换为密码登录时必须重新输入 SSH 登录密码",
  "serverModal.errPwRequired": "请输入该服务器的 SSH 登录密码",
  "serverModal.errKeyPathRequired": "请选择或填写本地私钥文件路径",
  "serverModal.errInvalidUrl": "云厂商控制台链接必须以 https:// 或 http:// 开头",

  // Fingerprint Dialog
  "fp.titleChanged": "警告：服务器主机指纹已发生变更",
  "fp.titleFirst": "首次连接：请确认服务器主机指纹",
  "fp.targetServer": "目标服务器：",
  "fp.oldFingerprint": "本地已记录的旧指纹：",
  "fp.newFingerprint": "本次连接收到的新指纹：",
  "fp.serverFingerprint": "服务器返回的 SHA256 指纹：",
  "fp.changedWarning":
    "系统已自动阻断本次连接。只有在你明确重装过系统或更换过该 IP 的服务器时，才应更新信任指纹；否则请点击「取消」并检查网络与云厂商后台。",
  "fp.firstInfo":
    "确认后将把该指纹写入本机信任列表。以后每次连接都会自动核对指纹，防止连错机器或中间人劫持。",
  "fp.confirmChanged": "我已确认重装，更新信任指纹",
  "fp.confirmFirst": "信任该指纹并继续",

  // Encrypted Backup Modals
  "backup.export.title": "导出加密备份 (.vpsbak)",
  "backup.export.subtitle":
    "使用 Argon2id + AES-256-GCM 整包加密，不再明文暴露 IP 与登录信息",
  "backup.export.keyLabel":
    "本次备份加密密钥（默认随机高强度密钥，也可直接改为自定义密码）",
  "backup.export.regenerate": "重新生成",
  "backup.export.keyPlaceholder": "至少 6 位密钥或自定义密码",
  "backup.export.hideKey": "隐藏密钥",
  "backup.export.showKey": "显示密钥",
  "backup.export.copyKey": "复制密钥",
  "backup.export.copyFailed": "复制到剪贴板失败，请手动选中上方密钥复制",
  "backup.export.errTooShort": "备份加密密钥/口令长度至少需要 6 位",
  "backup.export.warnTitle":
    "内含已托管主机的 SSH 私钥与登录密码，请务必妥善保存此备份密钥",
  "backup.export.warnDesc":
    "本 .vpsbak 使用 Argon2id + AES-256-GCM 整包加密，会自动打包本机已配置的 SSH 私钥（含私钥口令）以及密码登录主机的 SSH 密码，换电脑导入即可直接恢复连接；仍不含大模型 API Key。密钥不会写入文件，遗失无法找回，请勿泄露给他人。",
  "backup.export.submitting": "正在加密并保存...",
  "backup.export.submit": "选择位置并导出",

  "backup.import.title": "解密并导入备份文件",
  "backup.import.selected": "已选择：{filename}",
  "backup.import.keyLabel": "备份解密密钥 / 密码",
  "backup.import.keyPlaceholder": "例如：VPS-XXXXX-XXXXX-XXXXX-XXXXX 或自定义密码",
  "backup.import.errEmpty": "请输入导出时生成的备份密钥或密码",
  "backup.import.note":
    "解密全程在本地内存完成；导入将恢复服务器清单、资产台账、主机指纹，并自动还原备份内附带的 SSH 私钥与 SSH 登录密码（以本机随机密钥重新加密保存）。",
  "backup.import.submitting": "正在解密导入...",
  "backup.import.submit": "解密并导入",

  // Diagnostic Panel & Security Baseline
  "diag.securityTitle": "小白安全体检（只读基线）",
  "diag.securityScore": "安全评分 {score} / 100",
  "diag.panelAlertTitle": "检测到管理面板（{panels}）— 防火墙防锁机提醒",
  "diag.panelAlertLead":
    "安装管理面板的 VPS 通常由面板自带的「安全 / 防火墙」模块管理端口放行规则（底层可能是 iptables / firewalld / ufw）。",
  "diag.panelAlertStrong":
    "切勿在命令行直接执行 ufw enable、iptables 或 firewall-cmd 重置防火墙",
  "diag.panelAlertTail":
    "，否则极易把当前 SSH 端口和面板端口全部拦截在外面！如需开关端口，请统一在面板网页后台或云厂商「安全组」中操作。",
  "diag.metricFirewall": "防火墙",
  "diag.fwActive": "已开启{backend}",
  "diag.fwNeedAdmin": "需管理员权限查看",
  "diag.fwCheckPanel": "请核对面板防火墙",
  "diag.fwInactive": "未启用{backend}",
  "diag.fwNotInstalled": "未安装",
  "diag.metricFail2ban": "防爆破 (Fail2ban)",
  "diag.fail2banActive": "运行中",
  "diag.fail2banInactive": "未运行",
  "diag.metricSshPw": "SSH 密码登录",
  "diag.sshPwDisabled": "已禁用（安全）",
  "diag.sshPwEnabled": "允许密码",
  "diag.metricPorts": "公网监听端口",
  "diag.portsNone": "未检出",
  "diag.keyCtaTitle": "推荐防爆破加固：",
  "diag.keyCtaDesc":
    "一键生成并验证 SSH 密钥登录，确认连通后再安全关闭密码登录（防锁机）",
  "diag.keyCtaBtn": "一键开启密钥登录",
  "diag.scenariosTitle": "一键排障场景包（只读排查 + AI 通俗解读）",
  "diag.scenarioRunning": "正在只读排查并请 AI 解读...",
  "diag.scenario.disk_full.title": "磁盘快满了",
  "diag.scenario.disk_full.desc": "定位大目录与 Docker 缓存",
  "diag.scenario.high_load.title": "内存 / CPU 飙高",
  "diag.scenario.high_load.desc": "找出最耗资源的进程",
  "diag.scenario.service_down.title": "服务挂了 / 网站打不开",
  "diag.scenario.service_down.desc": "查异常服务与最近报错",
  "diag.scenario.reboot_check.title": "待重启确认",
  "diag.scenario.reboot_check.desc": "评估重启原因与影响范围",
  "diag.hideRaw": "收起原始输出",
  "diag.showRaw": "查看排查输出",
  "diag.suggestedSteps": "建议处理步骤：",
  "diag.confirmExec": "确认执行",
  "diag.execSuggestion": "执行此建议",
  "diag.blockedOutput": "已被高危拦截：{output}",
  "diag.exitCodeOutput": "[退出码 {code}]",
  "diag.aiFallback":
    "已完成只读排查，但 AI 解读未成功（{reason}），可点击右上角查看排查输出。",
  "diag.aiFallbackDefault": "请检查大模型设置",

  // Manual Command Panel
  "manual.title": "手动输入并执行命令",
  "manual.subtitle": "受高危黑名单保护 · 自动写入审计日志",
  "manual.quickLabel": "常用只读快捷填充：",
  "manual.quick.disk": "看磁盘",
  "manual.quick.memory": "看内存",
  "manual.quick.load": "看负载",
  "manual.quick.docker": "看容器",
  "manual.quick.failed": "看异常服务",
  "manual.placeholder":
    "直接输入要在该 VPS 上执行的命令，例如：df -h 或 systemctl status nginx",
  "manual.unlockHighRisk": "高危拦截 · 我已知晓风险，解锁执行",
  "manual.running": "执行中...",
  "manual.confirmRun": "确认立即执行",
  "manual.run": "执行命令",
  "manual.streaming": "正在实时接收服务器输出...",
  "manual.waitingOutput": "已建立 SSH 会话，等待命令输出...",
  "manual.blockedByGuard": "已被本地安全卫士阻断",
  "manual.doneExitCode": "执行完成（退出码 {code}）",
  "manual.auditForceUnlocked": "高危人工解锁 · 已重点记录审计",
  "manual.auditRecorded": "已写入审计日志",
  "manual.aiHint": "可让 AI 先脱敏再解读本次输出结果并给出下一步建议",
  "manual.aiAnalyzing": "AI 正在解读输出...",
  "manual.aiReanalyze": "重新解读输出",
  "manual.aiAnalyze": "AI 解读输出并给下一步建议",
  "manual.aiCardTitle": "AI 输出解读与后续建议",
  "manual.hideSanitized": "收起脱敏输出",
  "manual.showSanitized": "查看发往 AI 的脱敏输出",
  "manual.nextSteps": "建议的下一步操作：",
  "manual.fillAbove": "填入上方输入框",

  // Decision Drawer
  "drawer.anonId": "匿名代号 {id}",
  "drawer.lastInspected": "最近巡检：{time}",
  "drawer.regenerate": "重新生成建议",
  "drawer.readyTitle": "已完成本地只读体检，准备生成 AI 升级建议",
  "drawer.readyDesc":
    "点击下方按钮将仅发送脱敏后的匿名摘要给大模型，你可以先在下方展开预览发送内容。",
  "drawer.analyzing": "正在请大模型分析...",
  "drawer.generateBtn": "生成小白版升级建议",
  "drawer.localRiskTitle": "本地规则预判提醒",
  "drawer.preChecksTitle": "升级前检查项",
  "drawer.preChecksEmpty": "暂无特别前置检查",
  "drawer.rollbackTitle": "回滚与补救提示",
  "drawer.rollbackDefault": "建议在云厂商控制台提前创建磁盘快照，异常时一键回滚。",
  "drawer.stepsTitle": "建议操作步骤（默认只读，执行需逐条确认）",
  "drawer.badgeHighRisk": "高危拦截",
  "drawer.badgeCaution": "谨慎操作",
  "drawer.unlockBtn": "我已知晓风险，解锁执行",
  "drawer.execStep": "执行此步",
  "drawer.streamingNotice": "正在实时接收服务器输出（请勿关闭窗口）...",
  "drawer.blockedByGuard": "已被安全卫士阻断",
  "drawer.aiOutputHint":
    "看不懂输出？AI 会先脱敏（隐藏 IP/密钥）再给出通俗解读与下一步建议",
  "drawer.previewPayload": "预览发往大模型的脱敏 JSON（不含 IP / 备注名 / 密码）",
  "drawer.metricsToggle": "查看详细系统体检指标",
  "drawer.metricOs": "操作系统",
  "drawer.metricKernel": "内核版本",
  "drawer.metricUpdates": "待更新 / 安全更新",
  "drawer.metricUpdatesVal": "{total} 个 / ",
  "drawer.metricSecurityVal": "{security} 个安全补丁",
  "drawer.metricDisk": "根目录剩余空间",
  "drawer.metricDiskVal": "{free} GB（已用 {used}%）",
  "drawer.metricMemory": "可用内存 / 总内存",
  "drawer.metricServices": "关键服务",
  "drawer.metricServicesEmpty": "未检测到常见服务",

  // SSH Key Wizard Modal
  "sshKey.title": "一键 SSH 密钥登录向导",
  "sshKey.needFpTitle": "请先确认该服务器的主机指纹",
  "sshKey.needFpDesc":
    "为防范中间人攻击，部署密钥前需要先信任该服务器指纹。请先关闭本窗口，点击服务器卡片上的「只读巡检」并确认主机指纹，然后再回来一键开启密钥登录。",
  "sshKey.step1Title": "配置并验证 SSH 私钥登录",
  "sshKey.step1Ready": "已启用私钥登录",
  "sshKey.step1Pending": "待配置",
  "sshKey.step1ReadyDefault": "本面板当前已配置使用 SSH 私钥连接此服务器",
  "sshKey.localKeyPath": "本机私钥文件路径：",
  "sshKey.copyPath": "复制路径",
  "sshKey.openKeysDir": "打开密钥目录",
  "sshKey.pubFingerprint": "公钥指纹：{fp}",
  "sshKey.backupNotice":
    "重要提示：私钥仅保存在你当前电脑本地（已自动收紧文件权限，绝不上传云端）。换电脑前，只需在首页点击「导出加密备份 (.vpsbak)」，面板会自动将私钥一并整包加密备份，新电脑导入即可直接免密恢复！",
  "sshKey.rotateBtn": "更换 / 重新生成新密钥",
  "sshKey.modeGenerateTitle": "自动生成独立 Ed25519 密钥",
  "sshKey.modeGenerateBadge": "推荐小白",
  "sshKey.modeGenerateDesc":
    "一机一钥更安全，自动保存到本机 .ssh/vps-advisor 并上传公钥。",
  "sshKey.modeExistingTitle": "选用本机已有私钥文件",
  "sshKey.modeExistingDesc":
    "支持 OpenSSH 格式的 Ed25519 / RSA / ECDSA 私钥，仅向服务器写入对应公钥。",
  "sshKey.existingPathLabel": "本地私钥文件路径",
  "sshKey.existingPathPlaceholder": "例如 C:\\Users\\你的名字\\.ssh\\id_ed25519",
  "sshKey.existingPassphraseLabel": "私钥口令（如该私钥没有设口令请留空）",
  "sshKey.existingPassphrasePlaceholder": "留空表示无口令私钥",
  "sshKey.genPassphraseToggle":
    "高级选项：为新私钥附加口令保护（可选，小白留空即可）",
  "sshKey.genPassphrasePlaceholder":
    "可选：为私钥文件本身再加一层加密口令（留空则直接免密使用）",
  "sshKey.genPassphraseHint":
    "即使留空，私钥也仅存于你本机受权限保护目录，且本面板数据库已由你的主密码加密。",
  "sshKey.antiLockoutTitle": "防锁机保障：",
  "sshKey.antiLockoutDesc":
    "面板会先将公钥安全写入远端 ~/.ssh/authorized_keys，再用新私钥独立发起一次全新 SSH 连接测试；只有测试完全通过，才会把本面板切换为私钥登录并清除旧密码。任何一步失败，原密码登录丝毫不受影响。",
  "sshKey.cancelRotate": "取消更换",
  "sshKey.step1Busy": "正在部署公钥并独立验证私钥连接...",
  "sshKey.step1SubmitGenerate": "一键生成并启用密钥登录",
  "sshKey.step1SubmitExisting": "上传公钥并验证私钥登录",
  "sshKey.errPickKey": "选择私钥文件失败：{error}",
  "sshKey.errOpenKeysDir": "打开密钥目录失败：{error}",
  "sshKey.errNoExistingKey": "请先选择一个本地私钥文件",
  "sshKey.toastKeyReady": "「{label}」已切换为 SSH 私钥登录并验证连通",
  "sshKey.toastPwDisabled":
    "「{label}」已安全关闭 SSH 密码登录，建议重新执行只读巡检刷新安全评分",
  "sshKey.toastPwWritten": "「{label}」已完成 SSH 加固规则写入，请留意弹窗中的生效提示",

  "sshKey.step2Title": "SSH 私钥登录验证窗口（独立会话实测）",
  "sshKey.step2Passed": "已实测通过 ({ms}ms)",
  "sshKey.step2Failed": "连接验证失败",
  "sshKey.step2Locked": "完成第 1 步后解锁",
  "sshKey.step2Recommend": "建议亲测确认",
  "sshKey.step2LockedHint":
    "完成第 1 步部署公钥后，可在此打开独立的 SSH 私钥终端窗口，亲眼确认不输入密码即可登录并执行测试命令。",
  "sshKey.step2DescLead": "强制",
  "sshKey.step2DescStrong": "仅使用本地私钥（publickey）",
  "sshKey.step2DescTail": "发起全新独立 SSH 会话，绝不回退密码认证。",
  "sshKey.step2Verifying": "正在独立连接验证...",
  "sshKey.step2Rerun": "重新发起独立登录测试",
  "sshKey.step2Open": "打开 SSH 登录验证窗口",
  "sshKey.step2Latency": "耗时 {ms} ms",
  "sshKey.step2RunningCmd": "正在建立全新独立私钥会话并执行本次验证命令...",
  "sshKey.step2Connecting": "正在加载本机私钥并建立独立 SSH 会话...",
  "sshKey.step2OkBanner": "私钥登录验证成功！已确认不依赖密码即可登录该 VPS。",
  "sshKey.step2FailTitle": "私钥登录验证失败（请暂勿关闭密码登录）",
  "sshKey.step2FailUnknown": "未知连接错误",
  "sshKey.step2MatchedFp": "已匹配主机指纹：{fp}",
  "sshKey.step2QuickLabel": "快捷验证命令：",
  "sshKey.quick.identity": "身份与权限",
  "sshKey.quick.uptime": "系统与负载",
  "sshKey.quick.authKeys": "核对公钥文件",
  "sshKey.quick.disk": "根目录磁盘",
  "sshKey.step2CmdPlaceholder":
    "也可输入安全测试命令（如 hostname 或 ls -la），回车执行...",
  "sshKey.step2RunTest": "执行测试",
  "sshKey.step2CliHint": "也可复制下方命令到 Windows PowerShell / CMD 中亲自测试：",
  "sshKey.step2CliCopied": "已复制命令",
  "sshKey.step2CliCopy": "复制 SSH 命令",

  "sshKey.step3Title": "关闭服务器 SSH 密码登录（防暴力破解）",
  "sshKey.step3DisabledBadge": "已禁用密码（高安全）",
  "sshKey.step3AllowedBadge": "当前仍允许密码登录",
  "sshKey.step3OptionalBadge": "可选加固",
  "sshKey.step3LockedHint":
    "请先完成上方第 1 步并在第 2 步验证窗口确认私钥可独立登录，再决定是否彻底关闭服务器的密码登录入口。",
  "sshKey.step3DisabledDefault":
    "该服务器已关闭 SSH 密码登录，外部脚本已无法进行 SSH 密码暴力破解！",
  "sshKey.step3BackupPath": "原配置备份路径：{path}",
  "sshKey.step3ReinspectDone": "已完成最新巡检，安全评分与体检结果已同步刷新！",
  "sshKey.step3ReinspectHint":
    "点击右侧按钮可立即用新私钥执行只读巡检，实时刷新安全评分。",
  "sshKey.step3Reinspecting": "正在只读巡检...",
  "sshKey.step3ReinspectAgain": "再次刷新安全评分",
  "sshKey.step3ReinspectBtn": "立即只读巡检，刷新安全评分",
  "sshKey.step3ReinspectFailed": "刷新巡检失败：{error}",
  "sshKey.step3VerifiedOk":
    "本次已在上方验证窗口实测私钥登录成功（耗时 {ms} ms），可以放心继续。",
  "sshKey.step3VerifiedFail":
    "上方验证窗口刚刚实测私钥登录失败！为防止锁死服务器，已暂时禁止关闭密码登录，请先排查并在上方验证窗口重新测试通过。",
  "sshKey.step3VerifySuggest":
    "建议先点击上方第 2 步「打开 SSH 登录验证窗口」亲测一次独立私钥登录，确认无误后再关闭密码登录。",
  "sshKey.step3GuardTitle": "四重零锁机保护机制（修改失败自动秒级回滚）：",
  "sshKey.step3Guard1": "修改配置前先用当前私钥重新做一次独立连接预检",
  "sshKey.step3Guard2":
    "保持第 1 条 SSH 控制会话不断开，自动备份原 /etc/ssh/sshd_config 并兼容云商 sshd_config.d 覆盖规则",
  "sshKey.step3Guard3":
    "执行 sshd -t 语法校验与公钥生效检查通过后，才平滑重载 SSH 服务",
  "sshKey.step3Guard4":
    "重载后立即用私钥建立第 2 条全新独立会话复测；若复测有任何异常，立刻通过保持会话自动回滚原配置，绝不锁死服务器！",
  "sshKey.step3ConfirmCheck":
    "我已确认私钥登录正常，知晓关闭密码登录后仅支持私钥连接，并会妥善通过「导出加密备份」备份本机私钥。",
  "sshKey.step3Busy": "正在备份、加固并双会话复测中...",
  "sshKey.step3Submit": "安全关闭服务器 SSH 密码登录",
  "sshKey.footerNote":
    "私钥绝不随 AI 请求上传；导出 .vpsbak 时会用独立备份密钥整包加密保存",
  "sshKey.doneClose": "完成并关闭",
} as const;

export type TranslationKey = keyof typeof zhCN;
