import type { TranslationKey } from "./zh-CN";

export const zhTW: Record<TranslationKey, string> = {
  // Brand & App Shell
  "app.title": "VPS 智慧維運決策面板",
  "app.brandShort": "VPS 維運決策面板",
  "app.subtitle": "Linux 多發行版 · v0.8.2",
  "app.initLoading": "正在初始化本機安全環境...",
  "app.nav.overview": "伺服器總覽",
  "app.nav.audit": "執行與攔截稽核",
  "app.nav.settings": "AI 模型與安全設定",
  "app.lockButton": "鎖定本機資料庫",
  "app.sidebarPrivacyNote":
    "SSH 登入資訊已使用隨機金鑰本機加密，敏感資訊絕不上傳 AI 模型。",
  "app.migrationBanner":
    "安全升級遷移完成：已自動將 {count} 台歷史伺服器的 SSH 登入資訊轉為 256 位元隨機金鑰 AES-256-GCM 密文儲存，並清理了本機資料庫舊明文痕跡。",

  // Common Actions & Labels
  "common.cancel": "取消",
  "common.close": "關閉",
  "common.gotIt": "知道了",
  "common.refresh": "重新整理",
  "common.copy": "複製",
  "common.copied": "已複製",
  "common.copyCommand": "複製指令",
  "common.clear": "清空",
  "common.show": "顯示",
  "common.hide": "隱藏",
  "common.browse": "瀏覽選擇",
  "common.browseShort": "瀏覽...",
  "common.unknown": "未知",
  "common.noOutput": "(無輸出)",
  "common.noStdout": "(無標準輸出)",
  "common.language": "介面與 AI 語言",

  // Unlock / Master Password Gate
  "unlock.firstSetupTitle": "設定本機資料庫主密碼",
  "unlock.unlockTitle": "解鎖本機加密資料庫",
  "unlock.subtitle": "VPS 維運決策面板 · 隨機金鑰 AES-256-GCM 加密保護",
  "unlock.firstSetupDesc":
    "首次啟用加密儲存：系統將產生一把 256 位元隨機金鑰用於加密 SQLite 中的 SSH 登入資訊（IP、連接埠、使用者名稱、私鑰路徑與指紋），並以您的主密碼（Argon2id）封裝保護。",
  "unlock.upgradeFallbackDesc":
    "偵測到本機已存在加密保險庫，請輸入原主密碼以解鎖並自動升級 SQLite SSH 登入資訊加密。",
  "unlock.regularDesc":
    "每次啟動均需輸入主密碼解封本機隨機金鑰；關閉或鎖定後金鑰將立即從記憶體中抹除。",
  "unlock.legacyTitle": "偵測到歷史版本的伺服器資料",
  "unlock.legacyDesc":
    "設定主密碼後，程式會自動將已有伺服器的 SSH 登入資訊遷移為加密儲存並清理磁碟明文痕跡，所有伺服器與稽核紀錄完整保留。",
  "unlock.passwordLabelSetup": "設定主密碼（至少 6 位，請牢記）",
  "unlock.passwordLabel": "主密碼",
  "unlock.passwordPlaceholderSetup": "請輸入至少 6 位本機主密碼",
  "unlock.passwordPlaceholder": "請輸入本機主密碼",
  "unlock.confirmLabel": "確認主密碼",
  "unlock.confirmPlaceholder": "請再次輸入主密碼",
  "unlock.hidePassword": "隱藏密碼",
  "unlock.showPassword": "顯示密碼",
  "unlock.errTooShort": "主密碼長度至少需要 6 位，請重新輸入",
  "unlock.errMismatch": "兩次輸入的主密碼不一致，請核對",
  "unlock.submittingSetup": "正在初始化隨機金鑰並加密...",
  "unlock.submittingUnlock": "正在驗證並解鎖...",
  "unlock.submitSetup": "啟用加密並進入",
  "unlock.submitUnlock": "解鎖進入",
  "unlock.footerNote":
    "主密碼僅用於本機解封金鑰，絕不上傳網路；若遺忘主密碼將無法復原已加密的本機資料庫，請妥善保管（建議定期匯出加密備份）。",

  // Server Status & Decision Badges
  "status.online": "線上",
  "status.unknown": "待巡檢",
  "status.needs_credentials": "待補充憑證",
  "status.needs_fingerprint": "需確認指紋",
  "status.fingerprint_changed": "指紋變更已阻斷",
  "status.auth_failed": "密碼/驗證錯誤",
  "status.port_unreachable": "連接埠不通",

  "decision.upgrade_now": "可安心升級",
  "decision.security_only": "僅裝安全修補",
  "decision.snapshot_first": "先拍快照",
  "decision.hold": "建議暫緩",

  "decisionTitle.upgrade_now": "現在可以安心升級",
  "decisionTitle.security_only": "建議只裝安全性修補程式",
  "decisionTitle.snapshot_first": "請先拍快照再升級",
  "decisionTitle.hold": "暫時不要直接升級",

  "decisionBadge.upgrade_now": "建議立即升級",
  "decisionBadge.security_only": "僅安全更新",
  "decisionBadge.snapshot_first": "先備份快照",
  "decisionBadge.hold": "建議暫緩",

  "risk.low": "低風險",
  "risk.medium": "中等風險",
  "risk.high": "高風險",

  "followup.status.normal": "輸出正常",
  "followup.status.attention": "需要關注",
  "followup.status.action_needed": "建議進一步處理",

  "diag.status.normal": "狀態正常",
  "diag.status.attention": "需要關注",
  "diag.status.action_needed": "建議處理",

  // Control Panels
  "panel.bt_panel": "寶塔面板",
  "panel.aapanel": "aaPanel",
  "panel.1panel": "1Panel",
  "panel.cyberpanel": "CyberPanel",
  "panel.webmin": "Webmin",
  "panel.plesk": "Plesk",
  "panel.cpanel": "cPanel",
  "panel.directadmin": "DirectAdmin",

  // Safety Guard Rule Codes
  "guard.rm_force_recursive":
    "偵測到強制遞迴刪除指令 (rm -rf / --no-preserve-root)，可能導致系統或業務資料不可逆遺失",
  "guard.find_delete_system":
    "偵測到對根目錄或系統關鍵路徑執行 find -delete 批次刪除，極易破壞系統",
  "guard.sshd_config_edit":
    "偵測到修改 SSH 設定，設定失誤可能導致無法再次遠端登入伺服器",
  "guard.system_auth_file":
    "偵測到修改系統帳號密碼、sudoers 或磁碟掛載表，可能導致伺服器鎖死無法提權或開機",
  "guard.firewall_lockout":
    "偵測到啟用、修改或重設防火牆規則/服務，若未先放行目前 SSH 連接埠或伺服器裝有寶塔/1Panel 等管理面板，可能導致 SSH 連線被立即攔截鎖死",
  "guard.disk_format": "偵測到底層磁碟格式化或覆寫指令，極易破壞系統分割區",
  "guard.pipe_to_shell":
    "偵測到網路下載或 Base64 解碼後直接管線執行指令碼，存在嚴重安全風險",
  "guard.chmod_777_system":
    "偵測到對根目錄或系統關鍵目錄賦予 777 權限，會徹底破壞系統安全與 SSH 登入權限",
  "guard.chown_recursive_system":
    "偵測到遞迴修改系統核心目錄擁有者 (chown -R)，會導致 sudo 與 SSH 等關鍵服務失效",
  "guard.crontab_clear":
    "偵測到清空排程任務指令 (crontab -r)，會不可逆刪除目前使用者的全部排程任務",
  "guard.poweroff_shutdown":
    "偵測到關機指令，執行後伺服器將徹底離線，需透過雲端廠商主控台重新啟動",
  "guard.fork_bomb": "偵測到 Fork 炸彈模式，會導致伺服器資源耗盡當機",
  "guard.rm_split_flags":
    "偵測到遞迴強制或系統目錄刪除指令 (rm -r -f / 系統路徑)，可能導致資料不可逆遺失",
  "guard.reboot_system": "此指令會重新啟動伺服器，期間服務將短暫中斷",
  "guard.major_dist_upgrade":
    "此指令屬於大版本或相依性變更升級，建議先在雲端廠商後台建立快照",

  // Local Risk Flags
  "flag.disk_critically_low": "根目錄磁碟空間極低（<2GB 或使用率 ≥90%）",
  "flag.disk_low": "根目錄磁碟空間偏緊",
  "flag.memory_critically_low": "可用記憶體偏低（<256MB）",
  "flag.os_eol_or_near_eol": "系統版本已接近或超過官方維護期（EOL）",
  "flag.reboot_pending": "系統存在待重新啟動標記",
  "flag.has_security_updates": "存在待安裝的安全性更新",

  // Security Baseline Warnings
  "warning.control_panel_firewall_caution":
    "偵測到伺服器管理面板，防火牆規則可能由面板接管：請僅在面板「安全 / 防火牆」或雲端廠商安全群組中放行連接埠，切勿直接在命令列開啟 ufw 或修改 iptables 以免鎖機",
  "warning.panel_managed_firewall_check":
    "未檢出系統命令列防火牆活動規則，但已偵測到管理面板，請前往面板後台「安全 / 防火牆」及雲端廠商安全群組核對連接埠放行狀態",
  "warning.firewall_permission_unknown":
    "目前非 root 帳號無免密碼 sudo 權限，無法讀取底層防火牆狀態，請確認雲端廠商安全群組或以管理員權限複查",
  "warning.firewall_inactive":
    "未偵測到執行中的防火牆（ufw / firewalld / nftables / iptables），建議確認雲端廠商安全群組策略，或在確保放行目前 SSH 連接埠後再謹慎設定防火牆",
  "warning.fail2ban_inactive":
    "未啟用 Fail2ban 防暴力破解，公網 SSH 容易被指令碼掃描試密碼",
  "warning.ssh_root_password_enabled":
    "允許 root 直接以密碼登入 SSH，建議儘快改用強密碼或私鑰登入",
  "warning.ssh_password_auth_enabled":
    "SSH 允許密碼登入，建議確保密碼足夠複雜或改用金鑰",
  "warning.ssh_default_port_22":
    "SSH 使用預設 22 連接埠（較容易被自動化掃描）",
  "warning.database_port_publicly_exposed":
    "偵測到資料庫連接埠（3306/5432/6379/27017）疑似對公網開放，強烈建議收口為僅本機存取",

  // Overview Page
  "overview.title": "伺服器總覽",
  "overview.subtitle":
    "支援 Debian / Ubuntu / Rocky / Alma / CentOS / Alpine 多機巡檢、安全健檢與一鍵排障",
  "overview.btnImport": "匯入",
  "overview.btnImportTitle":
    "匯入加密備份 (.vpsbak)，亦相容舊版 JSON / CSV 表格匯入（自動相容 Excel UTF-8 / GBK 編碼）",
  "overview.btnExport": "匯出加密備份",
  "overview.btnExportTitle":
    "使用隨機高強度金鑰或自訂密碼，匯出 AES-256-GCM 加密備份 (.vpsbak)",
  "overview.btnInspectAll": "全部巡檢",
  "overview.btnInspectingProgress": "並發巡檢 ({done}/{total})",
  "overview.btnAddServer": "新增伺服器",
  "overview.summary.online": "線上 / 託管總數",
  "overview.summary.onlineUnit": "/ {total} 台",
  "overview.summary.alerts": "異常告警主機",
  "overview.summary.alertsUnit": "台（自動置頂）",
  "overview.summary.security": "待處理安全修補",
  "overview.summary.securityUnit": "個",
  "overview.summary.expiring": "30天內即將到期",
  "overview.summary.expiringUnit": "台",
  "overview.sortCurrent": "目前排序：",
  "overview.sortUrgency": "異常與緊急主機優先置頂",
  "overview.sortAdded": "依新增先後順序",
  "overview.sortSwitchToAdded": "切換為新增順序",
  "overview.sortSwitchToUrgency": "切換為異常優先",
  "overview.emptyTitle": "還沒有新增任何 VPS",
  "overview.emptyDesc":
    "點擊右上角「新增伺服器」（只需 4 項必填）或「匯入」已有備份即可開始健檢。",
  "overview.emptyAction": "新增第一台伺服器",
  "overview.card.console": "主控台",
  "overview.card.authKey": "私鑰登入",
  "overview.card.authPassword": "密碼登入",
  "overview.card.expiredDays": "已過期 {days} 天",
  "overview.card.expiresToday": "今日到期",
  "overview.card.expiresIn": "剩 {days} 天到期（{date}）",
  "overview.card.securityScore": "安全分 {score}",
  "overview.card.panelBadge": "面板：{panels}",
  "overview.card.panelTooltip":
    "偵測到管理面板，請僅在面板後台或雲端安全群組中管理防火牆連接埠，切勿以命令列直接開啟 ufw",
  "overview.card.os": "系統",
  "overview.card.updates": "更新 / 安全",
  "overview.card.diskFree": "剩餘磁碟",
  "overview.card.missingKeyHint":
    "本機找不到此伺服器的私鑰檔案（或需補充私鑰口令），點擊下方「補充私鑰」選擇後即可恢復巡檢。",
  "overview.card.missingPasswordHint":
    "從備份匯入後尚未設定登入密碼，點擊下方「補充密碼」填寫後即可開始唯讀巡檢。",
  "overview.card.notInspectedHint":
    "尚未執行唯讀健檢，點擊下方「唯讀巡檢」取得系統與安全狀態。",
  "overview.card.edit": "編輯",
  "overview.card.switchToKey": "一鍵換金鑰",
  "overview.card.disablePassword": "關密碼登入",
  "overview.card.keySecurity": "金鑰安全",
  "overview.card.switchToKeyTitle":
    "一鍵產生或部署 SSH 私鑰並驗證連線，支援隨後安全關閉密碼登入",
  "overview.card.manageKeyTitle":
    "管理 SSH 金鑰、開啟私鑰登入驗證視窗或關閉密碼登入",
  "overview.card.delete": "移除",
  "overview.card.fillKey": "補充私鑰",
  "overview.card.fillPassword": "補充密碼",
  "overview.card.inspecting": "巡檢中...",
  "overview.card.inspect": "唯讀巡檢",
  "overview.card.viewAdvice": "查看建議",
  "overview.missingKeysTitle":
    "⚠️ 備份匯出提醒：有 {count} 台主機的本機私鑰檔案或 SSH 密碼遺失/無法讀取，未能打包進剛才的 .vpsbak 檔案",
  "overview.missingKeysDesc":
    "涉及主機：{labels}。建議先點擊對應卡片「編輯」檢查私鑰路徑或重新輸入 SSH 密碼，或透過舊的加密備份復原憑證後再重新匯出。",
  "overview.importErrorsTitle": "匯入略過的無效紀錄明細（共 {count} 筆）：",
  "overview.importErrorsMore": "……其餘 {count} 筆已省略",
  "overview.toast.loadFailed": "讀取伺服器清單失敗：{error}",
  "overview.toast.savedOnline": "「{label}」已儲存並探活成功！",
  "overview.toast.updatedOnline": "「{label}」已更新並探活成功！",
  "overview.toast.savedProbeError": "已儲存「{label}」，但{message}",
  "overview.toast.updatedProbeError": "已更新「{label}」，但{message}",
  "overview.toast.fpConfirmed": "「{label}」指紋已確認，伺服器線上",
  "overview.toast.fpFailed": "指紋確認失敗：{error}",
  "overview.toast.fillCredFirst": "請先補充「{label}」的登入憑證後再開始巡檢",
  "overview.toast.inspectDone": "「{label}」唯讀巡檢完成",
  "overview.toast.inspectFailed": "巡檢失敗：{error}",
  "overview.toast.allMissingCreds":
    "目前伺服器均處於「待補充憑證」狀態，請先點擊卡片上的「補充密碼 / 補充私鑰」填寫登入憑證",
  "overview.toast.batchSkippedCreds": "另有 {count} 台待補充憑證已略過",
  "overview.toast.batchNeedsFp":
    "{count} 台需確認主機指紋（請單獨點擊卡片「唯讀巡檢」核對）",
  "overview.toast.batchDoneWithExtras":
    "已完成 {count} 台並發巡檢（{extras}），異常主機已自動置頂",
  "overview.toast.batchDone":
    "全部 {count} 台伺服器並發唯讀巡檢完成，異常主機已自動置頂",
  "overview.toast.openDrawerFailed": "開啟決策抽屜失敗：{error}",
  "overview.toast.openUrlFailed": "開啟主控台連結失敗：{error}",
  "overview.confirmDelete": "確定要移除伺服器「{label}」及其本機紀錄嗎？",
  "overview.toast.deleted": "已移除「{label}」",
  "overview.toast.deleteFailed": "刪除失敗：{error}",
  "overview.toast.importAdded": "新增 {count} 台",
  "overview.toast.importRecovered": "就地復原 {count} 台已有主機憑證",
  "overview.toast.importRestoredKeys": "共還原 {count} 份 SSH 私鑰",
  "overview.toast.importRestoredPasswords": "共還原 {count} 份 SSH 密碼",
  "overview.toast.importDuplicates": "略過已存在 {count} 台",
  "overview.toast.importInvalid": "格式無效 {count} 台",
  "overview.toast.importNeedsCreds":
    "（另有 {count} 台標記為「待補充憑證」，點擊卡片即可補錄）",
  "overview.toast.importSummary": "匯入完成：{parts}{suffix}",
  "overview.toast.importEmpty": "所選檔案中沒有可匯入的伺服器紀錄",
  "overview.toast.importCorruptBak":
    "所選 .vpsbak 檔案格式損毀或不是有效的加密備份",
  "overview.toast.importFailed": "匯入失敗：{error}",
  "overview.toast.reinspectWithScore":
    "已用新私鑰完成唯讀巡檢，最新安全評分：{score} / 100",
  "overview.toast.reinspectNoScore": "已用新私鑰完成唯讀巡檢，健檢狀態已重新整理",
  "overview.toast.exportBundledKeys": "已打包 {count} 份 SSH 私鑰",
  "overview.toast.exportBundledPasswords": "已打包 {count} 份 SSH 密碼",
  "overview.toast.exportNoKeys": "未含 SSH 憑證",
  "overview.toast.exportSuccessMissing":
    "已匯出加密備份至 {path}（共 {total} 台，{keySummary}，另有 {missing} 台本機憑證遺失，詳見上方黃色提醒）",
  "overview.toast.exportSuccess":
    "已匯出加密備份至 {path}（共 {total} 台，{keySummary}，Argon2id + AES-256-GCM 整包加密，請妥善保存備份金鑰）",

  // Audit Page
  "audit.title": "執行與攔截稽核",
  "audit.subtitle":
    "記錄每一次指令執行結果、高危攔截與人工強制解鎖紀錄，全部儲存在本機 SQLite",
  "audit.btnExport": "匯出加密備份 (.vpsbak)",
  "audit.loadFailed": "載入稽核日誌失敗：{error}",
  "audit.emptyTitle": "暫無執行紀錄",
  "audit.emptyDesc":
    "在決策抽屜中確認執行指令或觸發高危攔截後，紀錄會出現在這裡。",
  "audit.removedServer": "已移除伺服器",
  "audit.badgeBlocked": "高危攔截",
  "audit.badgeSuccess": "成功 (0)",
  "audit.badgeExitCode": "結束碼 {code}",
  "audit.badgeForceUnlocked": "高危規則 · 人工強制解鎖執行",
  "audit.exportMissing":
    "已匯出加密備份至 {path}（共 {total} 台，{keySummary}）。⚠️ 注意：以下主機在本機缺少私鑰檔案或 SSH 密碼，未能打包進備份：{labels}",
  "audit.exportSuccess":
    "已匯出加密備份至 {path}（共 {total} 台，{keySummary}，Argon2id + AES-256-GCM 整包加密，不含 AI API Key）",

  // Settings Page
  "settings.title": "AI 模型與安全設定",
  "settings.subtitle":
    "支援任意 OpenAI 相容介面，點擊下方常用服務商預設可一鍵自動填表",
  "settings.languageTitle": "介面與 AI 輸出語言",
  "settings.languageDesc":
    "切換後將立即更新整個桌面端介面，並讓 AI 升級建議、指令解讀與一鍵排障分析使用相同語言回覆。",
  "settings.presetsLabel": "常用服務商一鍵預設（免手填 URL）：",
  "settings.presetRecommended": "推薦",
  "settings.presetLocalOllama": "本機 Ollama",
  "settings.presetSiliconFlow": "矽基流動 SiliconFlow",
  "settings.presetDashScope": "阿里雲百煉 (千問)",
  "settings.presetAppliedLocal":
    "已一鍵填入「{name}」本機位址與推薦模型（本機 Ollama 無需填寫 API Key，可直接點「測試連線」並儲存）",
  "settings.presetAppliedRemote":
    "已一鍵填入「{name}」介面位址與推薦模型，貼上 API Key 後可先點「測試連線」再儲存",
  "settings.baseUrlLabel": "API 位址（Base URL）",
  "settings.baseUrlPlaceholder":
    "例如：https://api.deepseek.com/v1 或 https://api.openai.com/v1",
  "settings.modelLabel": "模型名稱（Model）",
  "settings.modelPlaceholder": "例如：deepseek-chat、gpt-4o-mini",
  "settings.apiKeyLabel": "API Key",
  "settings.apiKeyLocalOptional": "（本機可留空）",
  "settings.apiKeySavedHint": "已加密儲存（留空則保持不變）",
  "settings.apiKeyPlaceholderLocal": "本機 Ollama 無需填寫 API Key（留空即可）",
  "settings.apiKeyPlaceholderSaved": "••••••••（如需更換請重新輸入）",
  "settings.btnSave": "儲存設定",
  "settings.btnTest": "測試連線",
  "settings.savedMsg": "AI 模型設定已儲存（API Key 已加密儲存）",
  "settings.loadFailed": "讀取 AI 模型設定失敗：{error}",
  "settings.securityTitle": "本機加密與隱私狀態",
  "settings.btnLockNow": "立即鎖定資料庫（抹除記憶體金鑰）",
  "settings.dbEncryptionLabel": "SQLite SSH 登入資訊加密",
  "settings.dbEncryptionValue":
    "已啟用（256 位元隨機金鑰 DEK + 主密碼 Argon2id 信封 + AES-256-GCM）",
  "settings.credBackendLabel": "SSH 密碼 / API Key 憑證後端",
  "settings.credBackendKeyring":
    "系統憑證管理員（Windows 認證管理員 / Linux Secret Service）",
  "settings.credBackendVault":
    "本機加密保險庫（Argon2id + AES-256-GCM 原子落盤 + Zeroize）",
  "settings.dataDirLabel": "本機資料目錄（加密 SQLite 與稽核日誌）",
  "settings.btnOpenDir": "開啟目錄",
  "settings.sshKeysDirLabel": "本機 SSH 託管金鑰目錄（Ed25519 私鑰）",
  "settings.btnOpenKeysDir": "開啟金鑰目錄",
  "settings.privacyRedline":
    "隱私與落盤紅線：SQLite 中的核心 SSH 登入資訊（IP、連接埠、使用者名稱、驗證方式、私鑰路徑、主機指紋）全程密文落盤；匯出 .vpsbak 使用 Argon2id + AES-256-GCM 整包加密並自動打包已託管的 SSH 私鑰與 SSH 登入密碼（不含 AI API Key）；所有敏感欄位及原始日誌經執行期 DLP 驗證，絕不隨 AI 請求出網。",
  "settings.changePwTitle": "修改本機資料庫主密碼",
  "settings.changePwDesc":
    "僅使用新主密碼重新封裝 256 位元隨機金鑰信封，無需重建或重新匯入已有伺服器",
  "settings.currentPwLabel": "目前主密碼",
  "settings.currentPwPlaceholder": "輸入目前主密碼",
  "settings.newPwLabel": "新主密碼（≥ 6 位）",
  "settings.newPwPlaceholder": "輸入新主密碼",
  "settings.confirmNewPwLabel": "確認新主密碼",
  "settings.confirmNewPwPlaceholder": "再次輸入新主密碼",
  "settings.errCurrentPwEmpty": "請輸入目前主密碼",
  "settings.errNewPwShort": "新主密碼長度至少需要 6 位",
  "settings.errNewPwMismatch": "兩次輸入的新主密碼不一致",
  "settings.btnUpdatingPw": "正在更新主密碼...",
  "settings.btnUpdatePw": "更新主密碼",

  // Add / Edit Server Modal
  "serverModal.titleMissingKey": "補充匯入伺服器私鑰",
  "serverModal.titleMissingPw": "補充匯入伺服器密碼",
  "serverModal.titleEdit": "編輯伺服器",
  "serverModal.titleAdd": "新增伺服器",
  "serverModal.descMissingKey":
    "本機找不到此主機的私鑰檔案，請選擇本機私鑰路徑（或重新匯入含私鑰的 .vpsbak 備份）",
  "serverModal.descMissingPw":
    "此主機缺少本機 SSH 登入密碼（如來自 CSV/JSON 或舊版備份），補充後將立即加密儲存並探活",
  "serverModal.descEdit": "修改連線參數、憑證或資產備忘（密碼留空則保持不變）",
  "serverModal.descAdd": "只需填寫 4 項必填資訊，密碼僅加密儲存在本機",
  "serverModal.bannerMissingKey":
    "此伺服器使用私鑰登入，但目前電腦上找不到對應私鑰檔案。請在下方「進階選項」重新選擇本機私鑰檔案，或直接在首頁重新匯入含私鑰的 .vpsbak 加密備份即可自動修復。",
  "serverModal.bannerMissingPw":
    "此伺服器由備份匯入，尚未設定登入憑證。請在下方輸入 SSH 密碼（或切換為私鑰檔案）即可恢復巡檢。",
  "serverModal.labelName": "1. 伺服器備註名",
  "serverModal.placeholderName": "例如：日本1號、新加坡部落格機",
  "serverModal.labelHost": "2. IP 位址",
  "serverModal.placeholderHost": "例如：203.0.113.10",
  "serverModal.labelPort": "3. 連接埠",
  "serverModal.labelUsername": "使用者名稱",
  "serverModal.labelPassword": "4. SSH 密碼",
  "serverModal.labelPassphrase": "4. 私鑰口令（選填）",
  "serverModal.placeholderSwitchPw": "切換為密碼登入，請輸入 SSH 密碼",
  "serverModal.placeholderMissingPw": "請補充此伺服器的 SSH 登入密碼",
  "serverModal.placeholderClearPassphrase": "儲存後將清除已存私鑰口令",
  "serverModal.placeholderKeepUnchanged": "留空則保持原憑證不變",
  "serverModal.placeholderEnterPw": "輸入登入密碼",
  "serverModal.placeholderOptionalPassphrase": "若私鑰無口令可留空",
  "serverModal.clearPassphraseCheckbox":
    "清除已儲存的私鑰口令（改用無口令私鑰）",
  "serverModal.advancedToggle": "資產備忘與進階選項（到期提醒 / 價格 / 私鑰登入）",
  "serverModal.labelRegion": "地區 / 機房標籤",
  "serverModal.placeholderRegion": "例如：日本東京",
  "serverModal.labelPrice": "月付 / 年付價格",
  "serverModal.placeholderPrice": "例如：$5/月 或 NT$150/月",
  "serverModal.labelExpires": "到期日期（自動倒數提醒）",
  "serverModal.labelProviderUrl": "雲端廠商主控台連結",
  "serverModal.authPasswordRadio": "密碼登入（推薦新手）",
  "serverModal.authKeyRadio": "私鑰檔案登入",
  "serverModal.labelKeyPath":
    "本機私鑰路徑（支援一鍵瀏覽選擇或貼上 Windows 檔案總管路徑）",
  "serverModal.placeholderKeyPath": "例如：C:\\Users\\你的名稱\\.ssh\\id_ed25519",
  "serverModal.privacyNote":
    "提交後會自動執行一次唯讀探活；IP、密碼、價格與到期日僅儲存在本機，絕不上傳 AI 模型。",
  "serverModal.submitting": "正在儲存並探活...",
  "serverModal.submitEdit": "儲存修改並探活",
  "serverModal.submitAdd": "儲存並探活",
  "serverModal.errPickFile": "開啟檔案選擇框失敗：{error}",
  "serverModal.errEmptyLabel": "請填寫伺服器備註名，例如：日本1號",
  "serverModal.errInvalidIp": "請輸入合法的 IPv4 或 IPv6 位址",
  "serverModal.errInvalidPort": "連接埠必須在 1 到 65535 之間",
  "serverModal.errSwitchPwRequired": "切換為密碼登入時必須重新輸入 SSH 登入密碼",
  "serverModal.errPwRequired": "請輸入此伺服器的 SSH 登入密碼",
  "serverModal.errKeyPathRequired": "請選擇或填寫本機私鑰檔案路徑",
  "serverModal.errInvalidUrl": "雲端廠商主控台連結必須以 https:// 或 http:// 開頭",

  // Fingerprint Dialog
  "fp.titleChanged": "警告：伺服器主機指紋已發生變更",
  "fp.titleFirst": "首次連線：請確認伺服器主機指紋",
  "fp.targetServer": "目標伺服器：",
  "fp.oldFingerprint": "本機已記錄的舊指紋：",
  "fp.newFingerprint": "本次連線收到的新指紋：",
  "fp.serverFingerprint": "伺服器回傳的 SHA256 指紋：",
  "fp.changedWarning":
    "系統已自動阻斷本次連線。只有在您明確重裝過系統或更換過此 IP 的伺服器時，才應更新信任指紋；否則請點擊「取消」並檢查網路與雲端廠商後台。",
  "fp.firstInfo":
    "確認後將把此指紋寫入本機信任清單。以後每次連線都會自動核對指紋，防止連錯機器或中間人攻擊。",
  "fp.confirmChanged": "我已確認重裝，更新信任指紋",
  "fp.confirmFirst": "信任此指紋並繼續",

  // Encrypted Backup Modals
  "backup.export.title": "匯出加密備份 (.vpsbak)",
  "backup.export.subtitle":
    "使用 Argon2id + AES-256-GCM 整包加密，不再明文暴露 IP 與登入資訊",
  "backup.export.keyLabel":
    "本次備份加密金鑰（預設隨機高強度金鑰，也可直接改為自訂密碼）",
  "backup.export.regenerate": "重新產生",
  "backup.export.keyPlaceholder": "至少 6 位金鑰或自訂密碼",
  "backup.export.hideKey": "隱藏金鑰",
  "backup.export.showKey": "顯示金鑰",
  "backup.export.copyKey": "複製金鑰",
  "backup.export.copyFailed": "複製到剪貼簿失敗，請手動選取上方金鑰複製",
  "backup.export.errTooShort": "備份加密金鑰/口令長度至少需要 6 位",
  "backup.export.warnTitle":
    "內含已託管主機的 SSH 私鑰與登入密碼，請務必妥善保存此備份金鑰",
  "backup.export.warnDesc":
    "本 .vpsbak 使用 Argon2id + AES-256-GCM 整包加密，會自動打包本機已設定的 SSH 私鑰（含私鑰口令）以及密碼登入主機的 SSH 密碼，換電腦匯入即可直接還原連線；仍不含 AI API Key。金鑰不會寫入檔案，遺失無法找回，請勿洩漏給他人。",
  "backup.export.submitting": "正在加密並儲存...",
  "backup.export.submit": "選擇位置並匯出",

  "backup.import.title": "解密並匯入備份檔案",
  "backup.import.selected": "已選擇：{filename}",
  "backup.import.keyLabel": "備份解密金鑰 / 密碼",
  "backup.import.keyPlaceholder": "例如：VPS-XXXXX-XXXXX-XXXXX-XXXXX 或自訂密碼",
  "backup.import.errEmpty": "請輸入匯出時產生的備份金鑰或密碼",
  "backup.import.note":
    "解密全程在本機記憶體完成；匯入將復原伺服器清單、資產台帳、主機指紋，並自動還原備份內附帶的 SSH 私鑰與 SSH 登入密碼（以本機隨機金鑰重新加密儲存）。",
  "backup.import.submitting": "正在解密匯入...",
  "backup.import.submit": "解密並匯入",

  // Diagnostic Panel & Security Baseline
  "diag.securityTitle": "新手安全健檢（唯讀基線）",
  "diag.securityScore": "安全評分 {score} / 100",
  "diag.panelAlertTitle": "偵測到管理面板（{panels}）— 防火牆防鎖機提醒",
  "diag.panelAlertLead":
    "安裝管理面板的 VPS 通常由面板自帶的「安全 / 防火牆」模組管理連接埠放行規則（底層可能是 iptables / firewalld / ufw）。",
  "diag.panelAlertStrong":
    "切勿在命令列直接執行 ufw enable、iptables 或 firewall-cmd 重設防火牆",
  "diag.panelAlertTail":
    "，否則極易把目前 SSH 連接埠和面板連接埠全部攔截在外面！如需開關連接埠，請統一在面板網頁後台或雲端廠商「安全群組」中操作。",
  "diag.metricFirewall": "防火牆",
  "diag.fwActive": "已開啟{backend}",
  "diag.fwNeedAdmin": "需管理員權限檢視",
  "diag.fwCheckPanel": "請核對面板防火牆",
  "diag.fwInactive": "未啟用{backend}",
  "diag.fwNotInstalled": "未安裝",
  "diag.metricFail2ban": "防爆破 (Fail2ban)",
  "diag.fail2banActive": "執行中",
  "diag.fail2banInactive": "未執行",
  "diag.metricSshPw": "SSH 密碼登入",
  "diag.sshPwDisabled": "已停用（安全）",
  "diag.sshPwEnabled": "允許密碼",
  "diag.metricPorts": "公網監聽連接埠",
  "diag.portsNone": "未檢出",
  "diag.keyCtaTitle": "推薦防爆破加固：",
  "diag.keyCtaDesc":
    "一鍵產生並驗證 SSH 金鑰登入，確認連通後再安全關閉密碼登入（防鎖機）",
  "diag.keyCtaBtn": "一鍵開啟金鑰登入",
  "diag.scenariosTitle": "一鍵排障情境包（唯讀排查 + AI 白話解讀）",
  "diag.scenarioRunning": "正在唯讀排查並請 AI 解讀...",
  "diag.scenario.disk_full.title": "磁碟快滿了",
  "diag.scenario.disk_full.desc": "定位大目錄與 Docker 快取",
  "diag.scenario.high_load.title": "記憶體 / CPU 飆高",
  "diag.scenario.high_load.desc": "找出最耗資源的程序",
  "diag.scenario.service_down.title": "服務掛了 / 網站打不開",
  "diag.scenario.service_down.desc": "查異常服務與最近錯誤",
  "diag.scenario.reboot_check.title": "待重新啟動確認",
  "diag.scenario.reboot_check.desc": "評估重新啟動原因與影響範圍",
  "diag.hideRaw": "收起原始輸出",
  "diag.showRaw": "查看排查輸出",
  "diag.suggestedSteps": "建議處理步驟：",
  "diag.confirmExec": "確認執行",
  "diag.execSuggestion": "執行此建議",
  "diag.blockedOutput": "已被高危攔截：{output}",
  "diag.exitCodeOutput": "[結束碼 {code}]",
  "diag.aiFallback":
    "已完成唯讀排查，但 AI 解讀未成功（{reason}），可點擊右上角查看排查輸出。",
  "diag.aiFallbackDefault": "請檢查 AI 模型設定",

  // Manual Command Panel
  "manual.title": "手動輸入並執行指令",
  "manual.subtitle": "受高危黑名單保護 · 自動寫入稽核日誌",
  "manual.quickLabel": "常用唯讀快捷填充：",
  "manual.quick.disk": "看磁碟",
  "manual.quick.memory": "看記憶體",
  "manual.quick.load": "看負載",
  "manual.quick.docker": "看容器",
  "manual.quick.failed": "看異常服務",
  "manual.placeholder":
    "直接輸入要在此 VPS 上執行的指令，例如：df -h 或 systemctl status nginx",
  "manual.unlockHighRisk": "高危攔截 · 我已知曉風險，解鎖執行",
  "manual.running": "執行中...",
  "manual.confirmRun": "確認立即執行",
  "manual.run": "執行指令",
  "manual.streaming": "正在即時接收伺服器輸出...",
  "manual.waitingOutput": "已建立 SSH 工作階段，等待指令輸出...",
  "manual.blockedByGuard": "已被本機安全衛士阻斷",
  "manual.doneExitCode": "執行完成（結束碼 {code}）",
  "manual.auditForceUnlocked": "高危人工解鎖 · 已重點記錄稽核",
  "manual.auditRecorded": "已寫入稽核日誌",
  "manual.aiHint": "可讓 AI 先去敏再解讀本次輸出結果並給出下一步建議",
  "manual.aiAnalyzing": "AI 正在解讀輸出...",
  "manual.aiReanalyze": "重新解讀輸出",
  "manual.aiAnalyze": "AI 解讀輸出並給下一步建議",
  "manual.aiCardTitle": "AI 輸出解讀與後續建議",
  "manual.hideSanitized": "收起去敏輸出",
  "manual.showSanitized": "查看送往 AI 的去敏輸出",
  "manual.nextSteps": "建議的下一步操作：",
  "manual.fillAbove": "填入上方輸入框",

  // Decision Drawer
  "drawer.anonId": "匿名代號 {id}",
  "drawer.lastInspected": "最近巡檢：{time}",
  "drawer.regenerate": "重新產生建議",
  "drawer.readyTitle": "已完成本機唯讀健檢，準備產生 AI 升級建議",
  "drawer.readyDesc":
    "點擊下方按鈕將僅傳送去敏後的匿名摘要給 AI 模型，您可以先在下方展開預覽傳送內容。",
  "drawer.analyzing": "正在請 AI 模型分析...",
  "drawer.generateBtn": "產生新手版升級建議",
  "drawer.localRiskTitle": "本機規則預判提醒",
  "drawer.preChecksTitle": "升級前檢查項目",
  "drawer.preChecksEmpty": "暫無特別前置檢查",
  "drawer.rollbackTitle": "回滾與補救提示",
  "drawer.rollbackDefault": "建議在雲端廠商主控台提前建立磁碟快照，異常時一鍵回滾。",
  "drawer.stepsTitle": "建議操作步驟（預設唯讀，執行需逐條確認）",
  "drawer.badgeHighRisk": "高危攔截",
  "drawer.badgeCaution": "謹慎操作",
  "drawer.unlockBtn": "我已知曉風險，解鎖執行",
  "drawer.execStep": "執行此步",
  "drawer.streamingNotice": "正在即時接收伺服器輸出（請勿關閉視窗）...",
  "drawer.blockedByGuard": "已被安全衛士阻斷",
  "drawer.aiOutputHint":
    "看不懂輸出？AI 會先去敏（隱藏 IP/金鑰）再給出白話解讀與下一步建議",
  "drawer.previewPayload": "預覽送往 AI 模型的去敏 JSON（不含 IP / 備註名 / 密碼）",
  "drawer.metricsToggle": "查看詳細系統健檢指標",
  "drawer.metricOs": "作業系統",
  "drawer.metricKernel": "核心版本",
  "drawer.metricUpdates": "待更新 / 安全更新",
  "drawer.metricUpdatesVal": "{total} 個 / ",
  "drawer.metricSecurityVal": "{security} 個安全修補",
  "drawer.metricDisk": "根目錄剩餘空間",
  "drawer.metricDiskVal": "{free} GB（已用 {used}%）",
  "drawer.metricMemory": "可用記憶體 / 總記憶體",
  "drawer.metricServices": "關鍵服務",
  "drawer.metricServicesEmpty": "未偵測到常見服務",

  // SSH Key Wizard Modal
  "sshKey.title": "一鍵 SSH 金鑰登入精靈",
  "sshKey.needFpTitle": "請先確認此伺服器的主機指紋",
  "sshKey.needFpDesc":
    "為防範中間人攻擊，部署金鑰前需要先信任此伺服器指紋。請先關閉本視窗，點擊伺服器卡片上的「唯讀巡檢」並確認主機指紋，然後再回來一鍵開啟金鑰登入。",
  "sshKey.step1Title": "設定並驗證 SSH 私鑰登入",
  "sshKey.step1Ready": "已啟用私鑰登入",
  "sshKey.step1Pending": "待設定",
  "sshKey.step1ReadyDefault": "本面板目前已設定使用 SSH 私鑰連線此伺服器",
  "sshKey.localKeyPath": "本機私鑰檔案路徑：",
  "sshKey.copyPath": "複製路徑",
  "sshKey.openKeysDir": "開啟金鑰目錄",
  "sshKey.pubFingerprint": "公鑰指紋：{fp}",
  "sshKey.backupNotice":
    "重要提示：私鑰僅儲存在您目前電腦本機（已自動收緊檔案權限，絕不上傳雲端）。換電腦前，只需在首頁點擊「匯出加密備份 (.vpsbak)」，面板會自動將私鑰一併整包加密備份，新電腦匯入即可直接免密碼復原！",
  "sshKey.rotateBtn": "更換 / 重新產生新金鑰",
  "sshKey.modeGenerateTitle": "自動產生獨立 Ed25519 金鑰",
  "sshKey.modeGenerateBadge": "推薦新手",
  "sshKey.modeGenerateDesc":
    "一機一鑰更安全，自動儲存至本機 .ssh/vps-advisor 並上傳公鑰。",
  "sshKey.modeExistingTitle": "選用本機已有私鑰檔案",
  "sshKey.modeExistingDesc":
    "支援 OpenSSH 格式的 Ed25519 / RSA / ECDSA 私鑰，僅向伺服器寫入對應公鑰。",
  "sshKey.existingPathLabel": "本機私鑰檔案路徑",
  "sshKey.existingPathPlaceholder": "例如 C:\\Users\\你的名稱\\.ssh\\id_ed25519",
  "sshKey.existingPassphraseLabel": "私鑰口令（若此私鑰沒有設口令請留空）",
  "sshKey.existingPassphrasePlaceholder": "留空表示無口令私鑰",
  "sshKey.genPassphraseToggle":
    "進階選項：為新私鑰附加口令保護（可選，新手留空即可）",
  "sshKey.genPassphrasePlaceholder":
    "可選：為私鑰檔案本身再加一層加密口令（留空則直接免密碼使用）",
  "sshKey.genPassphraseHint":
    "即使留空，私鑰也僅存於您本機受權限保護目錄，且本面板資料庫已由您的主密碼加密。",
  "sshKey.antiLockoutTitle": "防鎖機保障：",
  "sshKey.antiLockoutDesc":
    "面板會先將公鑰安全寫入遠端 ~/.ssh/authorized_keys，再用新私鑰獨立發起一次全新 SSH 連線測試；只有測試完全通過，才會把本面板切換為私鑰登入並清除舊密碼。任何一步失敗，原密碼登入絲毫不受影響。",
  "sshKey.cancelRotate": "取消更換",
  "sshKey.step1Busy": "正在部署公鑰並獨立驗證私鑰連線...",
  "sshKey.step1SubmitGenerate": "一鍵產生並啟用金鑰登入",
  "sshKey.step1SubmitExisting": "上傳公鑰並驗證私鑰登入",
  "sshKey.errPickKey": "選擇私鑰檔案失敗：{error}",
  "sshKey.errOpenKeysDir": "開啟金鑰目錄失敗：{error}",
  "sshKey.errNoExistingKey": "請先選擇一個本機私鑰檔案",
  "sshKey.toastKeyReady": "「{label}」已切換為 SSH 私鑰登入並驗證連通",
  "sshKey.toastPwDisabled":
    "「{label}」已安全關閉 SSH 密碼登入，建議重新執行唯讀巡檢重新整理安全評分",
  "sshKey.toastPwWritten": "「{label}」已完成 SSH 加固規則寫入，請留意彈窗中的生效提示",

  "sshKey.step2Title": "SSH 私鑰登入驗證視窗（獨立工作階段實測）",
  "sshKey.step2Passed": "已實測通過 ({ms}ms)",
  "sshKey.step2Failed": "連線驗證失敗",
  "sshKey.step2Locked": "完成第 1 步後解鎖",
  "sshKey.step2Recommend": "建議親測確認",
  "sshKey.step2LockedHint":
    "完成第 1 步部署公鑰後，可在此開啟獨立的 SSH 私鑰終端視窗，親眼確認不輸入密碼即可登入並執行測試指令。",
  "sshKey.step2DescLead": "強制",
  "sshKey.step2DescStrong": "僅使用本機私鑰（publickey）",
  "sshKey.step2DescTail": "發起全新獨立 SSH 工作階段，絕不回退密碼驗證。",
  "sshKey.step2Verifying": "正在獨立連線驗證...",
  "sshKey.step2Rerun": "重新發起獨立登入測試",
  "sshKey.step2Open": "開啟 SSH 登入驗證視窗",
  "sshKey.step2Latency": "耗時 {ms} ms",
  "sshKey.step2RunningCmd": "正在建立全新獨立私鑰工作階段並執行本次驗證指令...",
  "sshKey.step2Connecting": "正在載入本機私鑰並建立獨立 SSH 工作階段...",
  "sshKey.step2OkBanner": "私鑰登入驗證成功！已確認不依賴密碼即可登入此 VPS。",
  "sshKey.step2FailTitle": "私鑰登入驗證失敗（請暫勿關閉密碼登入）",
  "sshKey.step2FailUnknown": "未知連線錯誤",
  "sshKey.step2MatchedFp": "已比對主機指紋：{fp}",
  "sshKey.step2QuickLabel": "快捷驗證指令：",
  "sshKey.quick.identity": "身分與權限",
  "sshKey.quick.uptime": "系統與負載",
  "sshKey.quick.authKeys": "核對公鑰檔案",
  "sshKey.quick.disk": "根目錄磁碟",
  "sshKey.step2CmdPlaceholder":
    "也可輸入安全測試指令（如 hostname 或 ls -la），按 Enter 執行...",
  "sshKey.step2RunTest": "執行測試",
  "sshKey.step2CliHint": "也可複製下方指令到 Windows PowerShell / CMD 中親自測試：",
  "sshKey.step2CliCopied": "已複製指令",
  "sshKey.step2CliCopy": "複製 SSH 指令",

  "sshKey.step3Title": "關閉伺服器 SSH 密碼登入（防暴力破解）",
  "sshKey.step3DisabledBadge": "已停用密碼（高安全）",
  "sshKey.step3AllowedBadge": "目前仍允許密碼登入",
  "sshKey.step3OptionalBadge": "可選加固",
  "sshKey.step3LockedHint":
    "請先完成上方第 1 步並在第 2 步驗證視窗確認私鑰可獨立登入，再決定是否徹底關閉伺服器的密碼登入入口。",
  "sshKey.step3DisabledDefault":
    "此伺服器已關閉 SSH 密碼登入，外部指令碼已無法進行 SSH 密碼暴力破解！",
  "sshKey.step3BackupPath": "原設定備份路徑：{path}",
  "sshKey.step3ReinspectDone": "已完成最新巡檢，安全評分與健檢結果已同步更新！",
  "sshKey.step3ReinspectHint":
    "點擊右側按鈕可立即以新私鑰執行唯讀巡檢，即時更新安全評分。",
  "sshKey.step3Reinspecting": "正在唯讀巡檢...",
  "sshKey.step3ReinspectAgain": "再次更新安全評分",
  "sshKey.step3ReinspectBtn": "立即唯讀巡檢，更新安全評分",
  "sshKey.step3ReinspectFailed": "重新巡檢失敗：{error}",
  "sshKey.step3VerifiedOk":
    "本次已在上方驗證視窗實測私鑰登入成功（耗時 {ms} ms），可以放心繼續。",
  "sshKey.step3VerifiedFail":
    "上方驗證視窗剛剛實測私鑰登入失敗！為防止鎖死伺服器，已暫時禁止關閉密碼登入，請先排查並在上方驗證視窗重新測試通過。",
  "sshKey.step3VerifySuggest":
    "建議先點擊上方第 2 步「開啟 SSH 登入驗證視窗」親測一次獨立私鑰登入，確認無誤後再關閉密碼登入。",
  "sshKey.step3GuardTitle": "四重零鎖機保護機制（修改失敗自動秒級回滾）：",
  "sshKey.step3Guard1": "修改設定前先用目前私鑰重新做一次獨立連線預檢",
  "sshKey.step3Guard2":
    "保持第 1 條 SSH 控制工作階段不斷線，自動備份原 /etc/ssh/sshd_config 並相容雲端廠商 sshd_config.d 覆蓋規則",
  "sshKey.step3Guard3":
    "執行 sshd -t 語法驗證與公鑰生效檢查通過後，才平滑重載 SSH 服務",
  "sshKey.step3Guard4":
    "重載後立即以私鑰建立第 2 條全新獨立工作階段複測；若複測有任何異常，立刻透過保持工作階段自動回滾原設定，絕不鎖死伺服器！",
  "sshKey.step3ConfirmCheck":
    "我已確認私鑰登入正常，知曉關閉密碼登入後僅支援私鑰連線，並會妥善透過「匯出加密備份」備份本機私鑰。",
  "sshKey.step3Busy": "正在備份、加固並雙工作階段複測中...",
  "sshKey.step3Submit": "安全關閉伺服器 SSH 密碼登入",
  "sshKey.footerNote":
    "私鑰絕不隨 AI 請求上傳；匯出 .vpsbak 時會以獨立備份金鑰整包加密儲存",
  "sshKey.doneClose": "完成並關閉",
};
