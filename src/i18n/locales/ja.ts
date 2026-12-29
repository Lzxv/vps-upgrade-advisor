import type { TranslationKey } from "./zh-CN";

export const ja: Record<TranslationKey, string> = {
  // Brand & App Shell
  "app.title": "VPS スマート運用・更新アドバイザー",
  "app.brandShort": "VPS 運用アドバイザー",
  "app.subtitle": "Linux マルチディストロ対応 · v0.8.2",
  "app.initLoading": "ローカルの安全な環境を初期化しています...",
  "app.nav.overview": "サーバー一覧",
  "app.nav.audit": "実行・ブロック監査ログ",
  "app.nav.settings": "AI・セキュリティ設定",
  "app.lockButton": "ローカルDBをロック",
  "app.sidebarPrivacyNote":
    "SSH 接続情報はランダム鍵でローカル暗号化され、機密情報が AI に送信されることはありません。",
  "app.migrationBanner":
    "セキュリティ移行完了：{count} 台の既存サーバーの SSH 接続情報を 256-bit ランダム鍵 (AES-256-GCM) で暗号化し、旧平文データを消去しました。",

  // Common Actions & Labels
  "common.cancel": "キャンセル",
  "common.close": "閉じる",
  "common.gotIt": "了解",
  "common.refresh": "更新",
  "common.copy": "コピー",
  "common.copied": "コピー済み",
  "common.copyCommand": "コマンドをコピー",
  "common.clear": "クリア",
  "common.show": "表示",
  "common.hide": "非表示",
  "common.browse": "参照...",
  "common.browseShort": "参照...",
  "common.unknown": "不明",
  "common.noOutput": "(出力なし)",
  "common.noStdout": "(標準出力なし)",
  "common.language": "UI / AI 表示言語",

  // Unlock / Master Password Gate
  "unlock.firstSetupTitle": "ローカルDB マスターパスワードを設定",
  "unlock.unlockTitle": "暗号化データベースをロック解除",
  "unlock.subtitle": "VPS 運用アドバイザー · ランダム鍵 AES-256-GCM 保護",
  "unlock.firstSetupDesc":
    "初回暗号化セットアップ：SQLite 内の SSH 接続情報（IP・ポート・ユーザー名・秘密鍵パス・フィンガープリント）を暗号化する 256-bit ランダム鍵を生成し、マスターパスワード（Argon2id）で保護します。",
  "unlock.upgradeFallbackDesc":
    "既存のローカル暗号化ボールトを検出しました。現在のマスターパスワードを入力してロック解除し、SQLite 暗号化へ自動アップグレードしてください。",
  "unlock.regularDesc":
    "起動ごとにマスターパスワードでランダム鍵を復号します。終了またはロック時にメモリから即座に消去されます。",
  "unlock.legacyTitle": "旧バージョンのサーバーデータを検出",
  "unlock.legacyDesc":
    "マスターパスワード設定後、既存サーバーの SSH 情報を自動的に暗号化移行しディスク上の平文痕跡を消去します。サーバー情報と監査ログはすべて保持されます。",
  "unlock.passwordLabelSetup": "マスターパスワード（6文字以上・要保管）",
  "unlock.passwordLabel": "マスターパスワード",
  "unlock.passwordPlaceholderSetup": "6文字以上のマスターパスワードを入力",
  "unlock.passwordPlaceholder": "マスターパスワードを入力",
  "unlock.confirmLabel": "マスターパスワード（確認）",
  "unlock.confirmPlaceholder": "もう一度入力してください",
  "unlock.hidePassword": "パスワードを隠す",
  "unlock.showPassword": "パスワードを表示",
  "unlock.errTooShort": "マスターパスワードは 6 文字以上で入力してください。",
  "unlock.errMismatch": "確認用マスターパスワードが一致しません。",
  "unlock.submittingSetup": "ランダム鍵を初期化・暗号化しています...",
  "unlock.submittingUnlock": "検証・ロック解除しています...",
  "unlock.submitSetup": "暗号化を有効にして開始",
  "unlock.submitUnlock": "ロック解除して開始",
  "unlock.footerNote":
    "マスターパスワードはローカル復号のみに使用され、外部へ送信されません。忘失すると暗号化DBは復元できないため、定期的な暗号化バックアップをおすすめします。",

  // Server Status & Decision Badges
  "status.online": "オンライン",
  "status.unknown": "未点検",
  "status.needs_credentials": "認証情報が必要",
  "status.needs_fingerprint": "ホスト鍵を確認",
  "status.fingerprint_changed": "ホスト鍵変更（遮断）",
  "status.auth_failed": "認証エラー",
  "status.port_unreachable": "ポート到達不可",

  "decision.upgrade_now": "安全に更新可",
  "decision.security_only": "セキュリティのみ",
  "decision.snapshot_first": "先にスナップショット",
  "decision.hold": "更新保留を推奨",

  "decisionTitle.upgrade_now": "安心してアップデートできます",
  "decisionTitle.security_only": "セキュリティパッチのみの適用を推奨",
  "decisionTitle.snapshot_first": "先にスナップショットを取得してください",
  "decisionTitle.hold": "今はアップデートを控えてください",

  "decisionBadge.upgrade_now": "即時更新推奨",
  "decisionBadge.security_only": "セキュリティ更新のみ",
  "decisionBadge.snapshot_first": "先にバックアップ",
  "decisionBadge.hold": "保留推奨",

  "risk.low": "低リスク",
  "risk.medium": "中リスク",
  "risk.high": "高リスク",

  "followup.status.normal": "正常",
  "followup.status.attention": "要注意",
  "followup.status.action_needed": "対応推奨",

  "diag.status.normal": "正常",
  "diag.status.attention": "要注意",
  "diag.status.action_needed": "対応推奨",

  // Control Panels
  "panel.bt_panel": "宝塔パネル (BT)",
  "panel.aapanel": "aaPanel",
  "panel.1panel": "1Panel",
  "panel.cyberpanel": "CyberPanel",
  "panel.webmin": "Webmin",
  "panel.plesk": "Plesk",
  "panel.cpanel": "cPanel",
  "panel.directadmin": "DirectAdmin",

  // Safety Guard Rule Codes
  "guard.rm_force_recursive":
    "強制再帰削除 (rm -rf / --no-preserve-root) を検出しました。システムやデータが復旧不能になる恐れがあります。",
  "guard.find_delete_system":
    "ルートや重要ディレクトリへの find -delete 一括削除を検出しました。OS が破損する恐れがあります。",
  "guard.sshd_config_edit":
    "SSH 設定ファイルの変更を検出しました。設定ミスによりリモート接続不能になる恐れがあります。",
  "guard.system_auth_file":
    "システム認証・sudoers・fstab の変更を検出しました。権限昇格や起動が不能になる恐れがあります。",
  "guard.firewall_lockout":
    "ファイアウォールの有効化・変更・リセットを検出しました。SSH ポート未許可や管理パネル (BT/1Panel/aaPanel) 導入済み環境では即座に締め出される危険があります。",
  "guard.disk_format":
    "低レベルなディスク初期化・上書きコマンドを検出しました。システム領域が破壊されます。",
  "guard.pipe_to_shell":
    "外部ダウンロードや Base64 デコード結果の直接パイプ実行は重大なセキュリティリスクがあります。",
  "guard.chmod_777_system":
    "システム重要ディレクトリへの 777 権限付与はセキュリティと SSH ログインを破壊します。",
  "guard.chown_recursive_system":
    "システムディレクトリへの再帰的所有者変更 (chown -R) は sudo や SSH を破損させます。",
  "guard.crontab_clear":
    "crontab 全削除 (crontab -r) を検出しました。現在の定期ジョブがすべて失われます。",
  "guard.poweroff_shutdown":
    "シャットダウンコマンドを検出しました。実行後はクラウドコンソールからの再起動が必要です。",
  "guard.fork_bomb":
    "フォークボムパターンを検出しました。サーバー資源を枯渇させフリーズを引き起こします。",
  "guard.rm_split_flags":
    "再帰強制またはシステム領域の削除 (rm -r -f) を検出しました。データ損失の危険があります。",
  "guard.reboot_system":
    "このコマンドはサーバーを再起動し、一時的なサービス停止が発生します。",
  "guard.major_dist_upgrade":
    "大規模アップグレードです。実行前にクラウドコンソールでスナップショット取得を推奨します。",

  // Local Risk Flags
  "flag.disk_critically_low": "ルート空き容量が危険水準です（<2GB または使用率 ≥90%）",
  "flag.disk_low": "ルートディスクの空き容量が少なくなっています",
  "flag.memory_critically_low": "空きメモリが危険水準です（<256MB）",
  "flag.os_eol_or_near_eol": "OS バージョンが公式サポート終了 (EOL) 付近または終了済みです",
  "flag.reboot_pending": "再起動が必要な保留状態が検出されました",
  "flag.has_security_updates": "未適用のセキュリティ更新があります",

  // Security Baseline Warnings
  "warning.control_panel_firewall_caution":
    "管理パネルを検出しました。ファイアウォールはパネル管理下にある可能性が高いため、ポート開閉はパネルの「セキュリティ/ファイアウォール」またはクラウドのセキュリティグループのみで行い、CLI から ufw enable や iptables 変更を絶対に実行しないでください。",
  "warning.panel_managed_firewall_check":
    "CLI 上の有効なファイアウォールは未検出ですが管理パネルが稼働中です。パネル管理画面とクラウドのセキュリティグループでポート設定を確認してください。",
  "warning.firewall_permission_unknown":
    "現在の非 root ユーザーにはパスワードなし sudo 権限がないためファイアウォール状態を取得できません。クラウドのセキュリティグループまたは管理者権限で確認してください。",
  "warning.firewall_inactive":
    "稼働中のホストファイアウォール (ufw / firewalld / nftables / iptables) が未検出です。クラウドのセキュリティグループを確認するか、SSH ポート許可後に慎重に設定してください。",
  "warning.fail2ban_inactive":
    "Fail2ban が未稼働のため、公開 SSH ポートがパスワード総当たり攻撃にさらされています。",
  "warning.ssh_root_password_enabled":
    "root の SSH パスワード直接ログインが許可されています。強力なパスワードまたは SSH 鍵認証への移行を推奨します。",
  "warning.ssh_password_auth_enabled":
    "SSH パスワード認証が有効です。複雑なパスワードを設定するか鍵認証へ移行してください。",
  "warning.ssh_default_port_22":
    "SSH がデフォルトの 22 番ポートで待ち受けています（自動スキャン対象になりやすいです）。",
  "warning.database_port_publicly_exposed":
    "データベースポート (3306/5432/6379/27017) が外部公開されている可能性があります。ローカル限定への制限を強く推奨します。",

  // Overview Page
  "overview.title": "サーバー一覧",
  "overview.subtitle":
    "Debian / Ubuntu / Rocky / Alma / CentOS / Alpine 対応の読み取り専用点検・セキュリティ診断・ワンクリック障害調査",
  "overview.btnImport": "インポート",
  "overview.btnImportTitle":
    "暗号化バックアップ (.vpsbak) または旧 JSON / CSV を読み込み（UTF-8 / GBK 自動対応）",
  "overview.btnExport": "暗号化バックアップ",
  "overview.btnExportTitle":
    "ランダム強力鍵または任意のパスフレーズで AES-256-GCM 暗号化バックアップ (.vpsbak) を出力",
  "overview.btnInspectAll": "すべて点検",
  "overview.btnInspectingProgress": "並列点検中 ({done}/{total})",
  "overview.btnAddServer": "サーバーを追加",
  "overview.summary.online": "オンライン / 管理数",
  "overview.summary.onlineUnit": "/ {total} 台",
  "overview.summary.alerts": "要注意・異常ホスト",
  "overview.summary.alertsUnit": "台（自動先頭表示）",
  "overview.summary.security": "未適用セキュリティ更新",
  "overview.summary.securityUnit": "件",
  "overview.summary.expiring": "30日以内に期限切れ",
  "overview.summary.expiringUnit": "台",
  "overview.sortCurrent": "並び順：",
  "overview.sortUrgency": "異常・緊急ホストを優先表示",
  "overview.sortAdded": "追加順",
  "overview.sortSwitchToAdded": "追加順に切替",
  "overview.sortSwitchToUrgency": "異常優先に切替",
  "overview.emptyTitle": "VPS がまだ登録されていません",
  "overview.emptyDesc":
    "右上の「サーバーを追加」（必須4項目のみ）または「インポート」から始めてください。",
  "overview.emptyAction": "最初のサーバーを追加",
  "overview.card.console": "コンソール",
  "overview.card.authKey": "秘密鍵認証",
  "overview.card.authPassword": "パスワード認証",
  "overview.card.expiredDays": "{days} 日前に期限切れ",
  "overview.card.expiresToday": "本日期限",
  "overview.card.expiresIn": "残り {days} 日（{date}）",
  "overview.card.securityScore": "安全スコア {score}",
  "overview.card.panelBadge": "パネル：{panels}",
  "overview.card.panelTooltip":
    "管理パネル検出済み。ポート管理はパネル画面またはクラウドセキュリティグループで行い、CLI から ufw enable を実行しないでください。",
  "overview.card.os": "OS",
  "overview.card.updates": "更新 / 安全",
  "overview.card.diskFree": "空き容量",
  "overview.card.missingKeyHint":
    "このPC上に秘密鍵ファイルが見つかりません（またはパスフレーズが必要）。下の「秘密鍵を設定」から指定してください。",
  "overview.card.missingPasswordHint":
    "バックアップからインポート済みですがパスワード未設定です。下の「パスワードを設定」を入力してください。",
  "overview.card.notInspectedHint":
    "まだ点検されていません。下の「読み取り点検」を実行してください。",
  "overview.card.edit": "編集",
  "overview.card.switchToKey": "鍵認証へ移行",
  "overview.card.disablePassword": "パスワード無効化",
  "overview.card.keySecurity": "鍵セキュリティ",
  "overview.card.switchToKeyTitle":
    "SSH 鍵の自動生成・配備・実接続テストを行い、安全にパスワード認証を無効化できます",
  "overview.card.manageKeyTitle":
    "SSH 鍵の管理、秘密鍵ログイン検証ウィンドウの起動、パスワード無効化を行います",
  "overview.card.delete": "削除",
  "overview.card.fillKey": "秘密鍵を設定",
  "overview.card.fillPassword": "パスワードを設定",
  "overview.card.inspecting": "点検中...",
  "overview.card.inspect": "読み取り点検",
  "overview.card.viewAdvice": "AI 提案を見る",
  "overview.missingKeysTitle":
    "⚠️ バックアップ注意：{count} 台のホストでローカル秘密鍵または SSH パスワードが欠損・読み取り不可のため、.vpsbak に含められませんでした",
  "overview.missingKeysDesc":
    "対象ホスト：{labels}。各カードの「編集」で秘密鍵パスや SSH パスワードを確認・再入力するか、旧バックアップから復元後に再出力してください。",
  "overview.importErrorsTitle": "スキップされた無効レコード（全 {count} 件）：",
  "overview.importErrorsMore": "…ほか {count} 件を省略",
  "overview.toast.loadFailed": "サーバー一覧の取得に失敗：{error}",
  "overview.toast.savedOnline": "「{label}」を保存し、接続確認に成功しました！",
  "overview.toast.updatedOnline": "「{label}」を更新し、接続確認に成功しました！",
  "overview.toast.savedProbeError": "「{label}」を保存しましたが：{message}",
  "overview.toast.updatedProbeError": "「{label}」を更新しましたが：{message}",
  "overview.toast.fpConfirmed": "「{label}」のホスト鍵を承認し、オンラインを確認しました",
  "overview.toast.fpFailed": "ホスト鍵の承認に失敗：{error}",
  "overview.toast.fillCredFirst":
    "点検前に「{label}」のログイン認証情報を設定してください",
  "overview.toast.inspectDone": "「{label}」の読み取り専用点検が完了しました",
  "overview.toast.inspectFailed": "点検に失敗：{error}",
  "overview.toast.allMissingCreds":
    "すべてのサーバーで認証情報が不足しています。先に各カードの「パスワードを設定 / 秘密鍵を設定」を行ってください。",
  "overview.toast.batchSkippedCreds": "認証情報未設定 {count} 台をスキップ",
  "overview.toast.batchNeedsFp":
    "{count} 台はホスト鍵の確認が必要（個別に「読み取り点検」を実行）",
  "overview.toast.batchDoneWithExtras":
    "{count} 台の並列点検が完了しました（{extras}）。異常ホストを先頭に固定しました。",
  "overview.toast.batchDone":
    "全 {count} 台の並列読み取り点検が完了しました。異常ホストを先頭に固定しました。",
  "overview.toast.openDrawerFailed": "提案パネルを開けません：{error}",
  "overview.toast.openUrlFailed": "コンソール URL を開けません：{error}",
  "overview.confirmDelete": "サーバー「{label}」とローカルの履歴を削除しますか？",
  "overview.toast.deleted": "「{label}」を削除しました",
  "overview.toast.deleteFailed": "削除に失敗：{error}",
  "overview.toast.importAdded": "{count} 台を追加",
  "overview.toast.importRecovered": "既存ホスト {count} 台の認証情報を復元",
  "overview.toast.importRestoredKeys": "計 {count} 個の SSH 秘密鍵を復元",
  "overview.toast.importRestoredPasswords": "計 {count} 件の SSH パスワードを復元",
  "overview.toast.importDuplicates": "重複 {count} 台をスキップ",
  "overview.toast.importInvalid": "無効 {count} 台",
  "overview.toast.importNeedsCreds":
    "（{count} 台は「認証情報が必要」として登録済み）",
  "overview.toast.importSummary": "インポート完了：{parts}{suffix}",
  "overview.toast.importEmpty": "インポート可能なサーバー情報が見つかりませんでした",
  "overview.toast.importCorruptBak":
    "選択された .vpsbak ファイルは破損しているか無効な暗号化バックアップです",
  "overview.toast.importFailed": "インポートに失敗：{error}",
  "overview.toast.reinspectWithScore":
    "新しい秘密鍵で読み取り点検を完了。最新セキュリティスコア：{score} / 100",
  "overview.toast.reinspectNoScore":
    "新しい秘密鍵で読み取り点検を完了し、診断状態を更新しました",
  "overview.toast.exportBundledKeys": "SSH 秘密鍵 {count} 個を同梱",
  "overview.toast.exportBundledPasswords": "SSH パスワード {count} 件を同梱",
  "overview.toast.exportNoKeys": "SSH 認証情報なし",
  "overview.toast.exportSuccessMissing":
    "{path} に暗号化バックアップを保存しました（計 {total} 台・{keySummary}・認証情報欠損 {missing} 台。上部の警告を確認）",
  "overview.toast.exportSuccess":
    "{path} に暗号化バックアップを保存しました（計 {total} 台・{keySummary}・Argon2id + AES-256-GCM）。バックアップ鍵を大切に保管してください。",

  // Audit Page
  "audit.title": "実行・ブロック監査ログ",
  "audit.subtitle":
    "すべてのコマンド実行結果・高リスク遮断・手動ロック解除をローカル SQLite に記録します",
  "audit.btnExport": "暗号化バックアップ (.vpsbak)",
  "audit.loadFailed": "監査ログの読み込みに失敗：{error}",
  "audit.emptyTitle": "実行ログはまだありません",
  "audit.emptyDesc":
    "提案パネルでコマンドを実行するか、安全ガードが遮断するとここに記録されます。",
  "audit.removedServer": "削除済みサーバー",
  "audit.badgeBlocked": "高リスク遮断",
  "audit.badgeSuccess": "成功 (0)",
  "audit.badgeExitCode": "終了コード {code}",
  "audit.badgeForceUnlocked": "高リスク · 手動強制解除で実行",
  "audit.exportMissing":
    "{path} に暗号化バックアップを保存しました（計 {total} 台・{keySummary}）。⚠️ 秘密鍵または SSH パスワードが見つからなかったホスト：{labels}",
  "audit.exportSuccess":
    "{path} に暗号化バックアップを保存しました（計 {total} 台・{keySummary}・Argon2id + AES-256-GCM・AI API Key は含みません）",

  // Settings Page
  "settings.title": "AI・セキュリティ設定",
  "settings.subtitle":
    "OpenAI 互換 API に幅広く対応。下のプリセットからワンクリックで入力できます",
  "settings.languageTitle": "インターフェース & AI 出力言語",
  "settings.languageDesc":
    "切り替えるとアプリ全体の表示が即座に更新され、AI のアップデート提案・コマンド出力解説・障害診断も同じ言語で回答します。",
  "settings.presetsLabel": "主要プロバイダー ワンクリック設定：",
  "settings.presetRecommended": "人気",
  "settings.presetLocalOllama": "ローカル Ollama",
  "settings.presetSiliconFlow": "SiliconFlow",
  "settings.presetDashScope": "Alibaba DashScope (Qwen)",
  "settings.presetAppliedLocal":
    "「{name}」のローカル URL とモデルを入力しました（ローカル Ollama は API Key 不要。そのまま「接続テスト」して保存できます）",
  "settings.presetAppliedRemote":
    "「{name}」の URL と推奨モデルを入力しました。API Key を貼り付けて「接続テスト」後に保存してください。",
  "settings.baseUrlLabel": "API Base URL",
  "settings.baseUrlPlaceholder":
    "例：https://api.openai.com/v1 または https://api.deepseek.com/v1",
  "settings.modelLabel": "モデル名 (Model)",
  "settings.modelPlaceholder": "例：gpt-4o-mini、deepseek-chat",
  "settings.apiKeyLabel": "API Key",
  "settings.apiKeyLocalOptional": "（ローカル環境は空欄可）",
  "settings.apiKeySavedHint": "暗号化保存済み（空欄で変更なし）",
  "settings.apiKeyPlaceholderLocal": "ローカル Ollama は API Key 不要（空欄でOK）",
  "settings.apiKeyPlaceholderSaved": "••••••••（変更する場合のみ再入力）",
  "settings.btnSave": "設定を保存",
  "settings.btnTest": "接続テスト",
  "settings.savedMsg": "AI 設定を保存しました（API Key は暗号化保存）",
  "settings.loadFailed": "AI 設定の読み込みに失敗：{error}",
  "settings.securityTitle": "ローカル暗号化・プライバシー状態",
  "settings.btnLockNow": "今すぐロック（メモリ鍵を消去）",
  "settings.dbEncryptionLabel": "SQLite SSH 接続情報の暗号化",
  "settings.dbEncryptionValue":
    "有効（256-bit ランダム DEK + マスター Argon2id 封筒 + AES-256-GCM）",
  "settings.credBackendLabel": "SSH パスワード / API Key 保管先",
  "settings.credBackendKeyring":
    "OS 資格情報ストア（Windows 資格情報マネージャー / Linux Secret Service）",
  "settings.credBackendVault":
    "ローカル暗号化ボールト（Argon2id + AES-256-GCM 原子書き込み + Zeroize）",
  "settings.dataDirLabel": "ローカルデータ保存先（暗号化 SQLite・監査ログ）",
  "settings.btnOpenDir": "フォルダを開く",
  "settings.sshKeysDirLabel": "管理 SSH 秘密鍵フォルダ（Ed25519）",
  "settings.btnOpenKeysDir": "鍵フォルダを開く",
  "settings.privacyRedline":
    "プライバシー保護原則：SQLite 内の SSH 接続情報（IP・ポート・ユーザー名・認証方式・鍵パス・ホスト指紋）は常に暗号化保存され、.vpsbak は Argon2id + AES-256-GCM で管理秘密鍵と SSH ログインパスワードごと一括暗号化されます（AI API Key は除外）。すべての AI 送信データは実行時 DLP 検査を通過します。",
  "settings.changePwTitle": "ローカルDB マスターパスワード変更",
  "settings.changePwDesc":
    "256-bit ランダム鍵の封筒のみを新しいパスワードで再暗号化します（サーバーの再登録不要）。",
  "settings.currentPwLabel": "現在のマスターパスワード",
  "settings.currentPwPlaceholder": "現在のパスワードを入力",
  "settings.newPwLabel": "新しいパスワード（6文字以上）",
  "settings.newPwPlaceholder": "新しいパスワードを入力",
  "settings.confirmNewPwLabel": "新しいパスワード（確認）",
  "settings.confirmNewPwPlaceholder": "もう一度入力",
  "settings.errCurrentPwEmpty": "現在のマスターパスワードを入力してください。",
  "settings.errNewPwShort": "新しいパスワードは 6 文字以上にしてください。",
  "settings.errNewPwMismatch": "新しいパスワードが一致しません。",
  "settings.btnUpdatingPw": "更新中...",
  "settings.btnUpdatePw": "マスターパスワードを更新",

  // Add / Edit Server Modal
  "serverModal.titleMissingKey": "インポートサーバーの秘密鍵を指定",
  "serverModal.titleMissingPw": "インポートサーバーのパスワードを入力",
  "serverModal.titleEdit": "サーバーを編集",
  "serverModal.titleAdd": "サーバーを追加",
  "serverModal.descMissingKey":
    "ローカルに秘密鍵が見つかりません。鍵ファイルを選択するか、鍵同梱の .vpsbak を再インポートしてください。",
  "serverModal.descMissingPw":
    "ローカルに SSH パスワードがありません（CSV/JSON や旧版バックアップ由来など）。入力すると暗号化保存して接続確認します。",
  "serverModal.descEdit":
    "接続設定・認証情報・資産メモを編集します（パスワード空欄で維持）。",
  "serverModal.descAdd":
    "必須4項目のみ。認証情報は端末内に暗号化保存されます。",
  "serverModal.bannerMissingKey":
    "このサーバーは秘密鍵認証ですが、ローカルに鍵ファイルが見つかりません。下の「詳細オプション」から秘密鍵を選択するか、秘密鍵を含む .vpsbak バックアップを再インポートしてください。",
  "serverModal.bannerMissingPw":
    "バックアップからインポートされましたが認証情報が未設定です。下に SSH パスワードを入力するか秘密鍵へ切り替えてください。",
  "serverModal.labelName": "1. サーバー表示名",
  "serverModal.placeholderName": "例：東京1号機、本番ブログ",
  "serverModal.labelHost": "2. IP アドレス",
  "serverModal.placeholderHost": "例：203.0.113.10",
  "serverModal.labelPort": "3. ポート",
  "serverModal.labelUsername": "ユーザー名",
  "serverModal.labelPassword": "4. SSH パスワード",
  "serverModal.labelPassphrase": "4. 秘密鍵パスフレーズ（任意）",
  "serverModal.placeholderSwitchPw":
    "パスワード認証へ切り替えるため SSH パスワードを入力",
  "serverModal.placeholderMissingPw": "このサーバーの SSH パスワードを入力",
  "serverModal.placeholderClearPassphrase":
    "保存時に登録済みパスフレーズを削除します",
  "serverModal.placeholderKeepUnchanged": "空欄のままなら変更しません",
  "serverModal.placeholderEnterPw": "ログインパスワードを入力",
  "serverModal.placeholderOptionalPassphrase": "パスフレーズ無しなら空欄",
  "serverModal.clearPassphraseCheckbox":
    "保存済みパスフレーズを消去する（無保護の秘密鍵に変更）",
  "serverModal.advancedToggle": "資産メモ & 詳細設定（契約期限 / 料金 / 秘密鍵認証）",
  "serverModal.labelRegion": "リージョン / 拠点タグ",
  "serverModal.placeholderRegion": "例：東京、シンガポール",
  "serverModal.labelPrice": "月額 / 年額コスト",
  "serverModal.placeholderPrice": "例：¥750/月 または $5/mo",
  "serverModal.labelExpires": "更新・期限日（カウントダウン通知）",
  "serverModal.labelProviderUrl": "クラウド管理コンソール URL",
  "serverModal.authPasswordRadio": "パスワード認証（初心者向け）",
  "serverModal.authKeyRadio": "SSH 秘密鍵ファイル",
  "serverModal.labelKeyPath": "ローカル秘密鍵ファイルパス",
  "serverModal.placeholderKeyPath": "例：C:\\Users\\ユーザー名\\.ssh\\id_ed25519",
  "serverModal.privacyNote":
    "保存時に読み取り専用の接続テストを行います。IP・パスワード・料金・期限日はローカル限定で AI に送信されません。",
  "serverModal.submitting": "保存・接続テスト中...",
  "serverModal.submitEdit": "変更を保存して接続確認",
  "serverModal.submitAdd": "保存して接続確認",
  "serverModal.errPickFile": "ファイル選択を開けませんでした：{error}",
  "serverModal.errEmptyLabel": "サーバー表示名を入力してください（例：東京1号機）。",
  "serverModal.errInvalidIp": "有効な IPv4 または IPv6 アドレスを入力してください。",
  "serverModal.errInvalidPort": "ポート番号は 1〜65535 の範囲で入力してください。",
  "serverModal.errSwitchPwRequired":
    "パスワード認証へ切り替える際は SSH パスワードの入力が必要です。",
  "serverModal.errPwRequired": "SSH パスワードを入力してください。",
  "serverModal.errKeyPathRequired": "ローカル秘密鍵のパスを指定してください。",
  "serverModal.errInvalidUrl":
    "管理コンソール URL は https:// または http:// で始めてください。",

  // Fingerprint Dialog
  "fp.titleChanged": "警告：サーバーのホスト鍵指紋が変更されました",
  "fp.titleFirst": "初回接続：サーバーのホスト鍵指紋を確認してください",
  "fp.targetServer": "接続先サーバー：",
  "fp.oldFingerprint": "ローカルに保存済みの旧指紋：",
  "fp.newFingerprint": "今回受信した新しい指紋：",
  "fp.serverFingerprint": "サーバーの SHA256 指紋：",
  "fp.changedWarning":
    "安全のため接続を自動遮断しました。OS を再インストールした場合やサーバーを入れ替えた場合のみ更新してください。心当たりがなければキャンセルしネットワークを確認してください。",
  "fp.firstInfo":
    "承認するとこの指紋がローカル信頼リストに保存され、次回以降の中間者攻撃（MITM）を自動検知します。",
  "fp.confirmChanged": "再構築済みを確認・指紋を更新",
  "fp.confirmFirst": "この指紋を信頼して続行",

  // Encrypted Backup Modals
  "backup.export.title": "暗号化バックアップ (.vpsbak) を出力",
  "backup.export.subtitle":
    "Argon2id + AES-256-GCM で一括暗号化し、平文の IP や秘密鍵を残しません",
  "backup.export.keyLabel":
    "バックアップ暗号化鍵（デフォルトは強力なランダム鍵・任意パスワードに変更可）",
  "backup.export.regenerate": "再生成",
  "backup.export.keyPlaceholder": "6文字以上の鍵またはパスフレーズ",
  "backup.export.hideKey": "鍵を隠す",
  "backup.export.showKey": "鍵を表示",
  "backup.export.copyKey": "鍵をコピー",
  "backup.export.copyFailed":
    "クリップボードへのコピーに失敗しました。手動で選択してコピーしてください。",
  "backup.export.errTooShort":
    "バックアップ暗号化鍵/パスフレーズは 6 文字以上必要です。",
  "backup.export.warnTitle":
    "SSH 秘密鍵とログインパスワードを含みます — このバックアップ鍵を厳重に保管してください",
  "backup.export.warnDesc":
    "この .vpsbak は Argon2id + AES-256-GCM で暗号化され、管理中の SSH 秘密鍵（パスフレーズ含む）およびパスワード認証ホストの SSH パスワードも同梱されます。AI API Key は含まれません。暗号化鍵はファイルに保存されないため紛失すると復元できません。",
  "backup.export.submitting": "暗号化・保存中...",
  "backup.export.submit": "保存先を選択して出力",

  "backup.import.title": "バックアップを復号してインポート",
  "backup.import.selected": "選択ファイル：{filename}",
  "backup.import.keyLabel": "バックアップ復号鍵 / パスフレーズ",
  "backup.import.keyPlaceholder":
    "例：VPS-XXXXX-XXXXX-XXXXX-XXXXX または任意パスワード",
  "backup.import.errEmpty": "バックアップ復号鍵またはパスワードを入力してください。",
  "backup.import.note":
    "復号はすべてローカルメモリ内で完結します。サーバー一覧・資産メモ・ホスト指紋に加え、同梱された SSH 秘密鍵と SSH ログインパスワードも自動復元されます。",
  "backup.import.submitting": "復号・インポート中...",
  "backup.import.submit": "復号してインポート",

  // Diagnostic Panel & Security Baseline
  "diag.securityTitle": "初心者向けセキュリティ診断（読み取り専用）",
  "diag.securityScore": "安全スコア {score} / 100",
  "diag.panelAlertTitle":
    "管理パネル検出（{panels}）— ファイアウォール閉め出し注意",
  "diag.panelAlertLead":
    "管理パネル導入済み VPS では、ポート開放は通常パネル内蔵の「セキュリティ / ファイアウォール」機能で管理されます（裏側は iptables / firewalld / ufw）。",
  "diag.panelAlertStrong":
    "CLI から ufw enable や iptables / firewall-cmd のリセットを絶対に実行しないでください",
  "diag.panelAlertTail":
    "。SSH ポートやパネルポートごと締め出される原因になります。ポート設定は必ずパネル画面またはクラウドの「セキュリティグループ」で行ってください。",
  "diag.metricFirewall": "ファイアウォール",
  "diag.fwActive": "有効{backend}",
  "diag.fwNeedAdmin": "sudo 権限が必要",
  "diag.fwCheckPanel": "パネル側を確認",
  "diag.fwInactive": "無効{backend}",
  "diag.fwNotInstalled": "未導入",
  "diag.metricFail2ban": "総当たり対策 (Fail2ban)",
  "diag.fail2banActive": "稼働中",
  "diag.fail2banInactive": "停止中",
  "diag.metricSshPw": "SSH パスワード認証",
  "diag.sshPwDisabled": "無効化済み（安全）",
  "diag.sshPwEnabled": "許可中",
  "diag.metricPorts": "公開待ち受けポート",
  "diag.portsNone": "未検出",
  "diag.keyCtaTitle": "おすすめの総当たり対策：",
  "diag.keyCtaDesc":
    "SSH 鍵を自動生成・接続テストしてから安全にパスワードログインを無効化（ロックアウト防止）",
  "diag.keyCtaBtn": "ワンクリック鍵認証へ",
  "diag.scenariosTitle": "ワンクリック障害診断パック（読み取り調査 + AI 解説）",
  "diag.scenarioRunning": "読み取り調査・AI 解析中...",
  "diag.scenario.disk_full.title": "ディスク残量不足",
  "diag.scenario.disk_full.desc": "大容量フォルダと Docker キャッシュを特定",
  "diag.scenario.high_load.title": "CPU / メモリ高騰",
  "diag.scenario.high_load.desc": "負荷の高いプロセスを特定",
  "diag.scenario.service_down.title": "サービス停止 / サイト不通",
  "diag.scenario.service_down.desc": "失敗ユニットと直近エラーを確認",
  "diag.scenario.reboot_check.title": "再起動の影響確認",
  "diag.scenario.reboot_check.desc": "再起動理由とサービスへの影響を評価",
  "diag.hideRaw": "生ログを閉じる",
  "diag.showRaw": "調査ログを見る",
  "diag.suggestedSteps": "推奨対応ステップ：",
  "diag.confirmExec": "実行を確定",
  "diag.execSuggestion": "この提案を実行",
  "diag.blockedOutput": "安全ガードにより遮断：{output}",
  "diag.exitCodeOutput": "[終了コード {code}]",
  "diag.aiFallback":
    "読み取り調査は完了しましたが AI 解説に失敗しました（{reason}）。右上から調査ログを確認できます。",
  "diag.aiFallbackDefault": "AI 設定を確認してください",

  // Manual Command Panel
  "manual.title": "手動コマンド入力・実行",
  "manual.subtitle": "高リスク遮断保護 · 監査ログへ自動記録",
  "manual.quickLabel": "よく使う読み取りプリセット：",
  "manual.quick.disk": "ディスク",
  "manual.quick.memory": "メモリ",
  "manual.quick.load": "負荷",
  "manual.quick.docker": "コンテナ",
  "manual.quick.failed": "異常サービス",
  "manual.placeholder":
    "この VPS で実行するコマンドを入力（例：df -h や systemctl status nginx）",
  "manual.unlockHighRisk": "高リスク遮断 · 理解した上でロック解除",
  "manual.running": "実行中...",
  "manual.confirmRun": "今すぐ実行を確定",
  "manual.run": "コマンド実行",
  "manual.streaming": "サーバー出力をリアルタイム受信中...",
  "manual.waitingOutput": "SSH 接続確立済み、出力を待機中...",
  "manual.blockedByGuard": "ローカル安全ガードにより遮断されました",
  "manual.doneExitCode": "実行完了（終了コード {code}）",
  "manual.auditForceUnlocked": "高リスク手動解除 · 監査ログへ重点記録",
  "manual.auditRecorded": "監査ログに記録済み",
  "manual.aiHint":
    "出力を自動マスキング（IP/鍵を除去）してから AI にわかりやすく解説させ、次の手順を提案できます",
  "manual.aiAnalyzing": "AI が出力を解析中...",
  "manual.aiReanalyze": "出力を再解析",
  "manual.aiAnalyze": "AI で出力を解説・次の提案を表示",
  "manual.aiCardTitle": "AI 出力解説と次のアクション",
  "manual.hideSanitized": "マスキング済み出力を閉じる",
  "manual.showSanitized": "AI に送信したマスキング済み出力を確認",
  "manual.nextSteps": "推奨される次のステップ：",
  "manual.fillAbove": "上の入力欄にセット",

  // Decision Drawer
  "drawer.anonId": "匿名ID {id}",
  "drawer.lastInspected": "最終点検：{time}",
  "drawer.regenerate": "提案を再生成",
  "drawer.readyTitle": "読み取り点検が完了しました — AI 更新提案を生成できます",
  "drawer.readyDesc":
    "下のボタンを押すと、IP や鍵を除去した匿名サマリーのみを AI に送信します。送信内容は下で事前に確認できます。",
  "drawer.analyzing": "AI が分析しています...",
  "drawer.generateBtn": "初心者向け更新提案を生成",
  "drawer.localRiskTitle": "ローカルルールによる事前警告",
  "drawer.preChecksTitle": "更新前チェック項目",
  "drawer.preChecksEmpty": "特別な事前チェックは不要です",
  "drawer.rollbackTitle": "ロールバック・復旧ヒント",
  "drawer.rollbackDefault":
    "万が一に備え、クラウドコンソールで事前にディスクスナップショットを作成しておくことを推奨します。",
  "drawer.stepsTitle": "推奨操作ステップ（デフォルト読み取り専用・1件ずつ確認）",
  "drawer.badgeHighRisk": "高リスク遮断",
  "drawer.badgeCaution": "要注意",
  "drawer.unlockBtn": "リスクを理解し、実行を解除",
  "drawer.execStep": "このステップを実行",
  "drawer.streamingNotice":
    "サーバー出力をリアルタイム受信中（ウィンドウを閉じないでください）...",
  "drawer.blockedByGuard": "安全ガードにより遮断されました",
  "drawer.aiOutputHint":
    "出力の意味が分からない場合は、AI が IP/鍵を隠した上で分かりやすく解説し次の手順を提案します",
  "drawer.previewPayload":
    "AI へ送信するマスキング済み JSON を確認（IP・名前・パスワード除外）",
  "drawer.metricsToggle": "詳細なシステム診断メトリクスを表示",
  "drawer.metricOs": "OS",
  "drawer.metricKernel": "カーネル",
  "drawer.metricUpdates": "更新 / セキュリティ",
  "drawer.metricUpdatesVal": "{total} 件 / ",
  "drawer.metricSecurityVal": "セキュリティ {security} 件",
  "drawer.metricDisk": "ルート空き容量",
  "drawer.metricDiskVal": "{free} GB（使用率 {used}%）",
  "drawer.metricMemory": "空き / 総メモリ",
  "drawer.metricServices": "主要サービス",
  "drawer.metricServicesEmpty": "主要サービスは未検出",

  // SSH Key Wizard Modal
  "sshKey.title": "ワンクリック SSH 鍵ログイン設定ウィザード",
  "sshKey.needFpTitle": "先にサーバーのホスト鍵指紋を承認してください",
  "sshKey.needFpDesc":
    "中間者攻撃を防ぐため、鍵を配備する前にサーバーのホスト指紋を信頼する必要があります。一度閉じてカード上の「読み取り点検」を実行し指紋を承認してから再度開いてください。",
  "sshKey.step1Title": "SSH 秘密鍵ログインの設定と検証",
  "sshKey.step1Ready": "秘密鍵認証 有効",
  "sshKey.step1Pending": "未設定",
  "sshKey.step1ReadyDefault":
    "このサーバーは現在 SSH 秘密鍵で接続するよう設定されています",
  "sshKey.localKeyPath": "ローカル秘密鍵パス：",
  "sshKey.copyPath": "パスをコピー",
  "sshKey.openKeysDir": "鍵フォルダを開く",
  "sshKey.pubFingerprint": "公開鍵指紋：{fp}",
  "sshKey.backupNotice":
    "重要：秘密鍵はこの PC 内にのみ厳格な権限で保存されクラウドへ送信されません。PC 移行時はホーム画面の「暗号化バックアップ (.vpsbak)」で秘密鍵ごと一括暗号化出力でき、新しい PC でそのまま復元できます。",
  "sshKey.rotateBtn": "鍵を交換 / 再生成",
  "sshKey.modeGenerateTitle": "専用の Ed25519 鍵を自動生成",
  "sshKey.modeGenerateBadge": "初心者推奨",
  "sshKey.modeGenerateDesc":
    "ホストごとに独立した鍵を作成し、.ssh/vps-advisor へ保存・公開鍵を自動配備します。",
  "sshKey.modeExistingTitle": "既存のローカル秘密鍵を使用",
  "sshKey.modeExistingDesc":
    "OpenSSH 形式の Ed25519 / RSA / ECDSA 秘密鍵に対応。対応する公開鍵のみを配備します。",
  "sshKey.existingPathLabel": "ローカル秘密鍵ファイルのパス",
  "sshKey.existingPathPlaceholder": "例：C:\\Users\\ユーザー名\\.ssh\\id_ed25519",
  "sshKey.existingPassphraseLabel": "秘密鍵パスフレーズ（未設定なら空欄）",
  "sshKey.existingPassphrasePlaceholder": "パスフレーズ無しなら空欄",
  "sshKey.genPassphraseToggle":
    "詳細オプション：新しい秘密鍵にパスフレーズを追加（任意・初心者は空欄でOK）",
  "sshKey.genPassphrasePlaceholder":
    "任意：秘密鍵ファイル自体をさらに保護するパスフレーズ",
  "sshKey.genPassphraseHint":
    "空欄でも秘密鍵は権限保護フォルダに保存され、アプリ DB 自体もマスターパスワードで暗号化されています。",
  "sshKey.antiLockoutTitle": "ロックアウト防止保証：",
  "sshKey.antiLockoutDesc":
    "まず遠隔の ~/.ssh/authorized_keys に公開鍵を安全に追記し、新しい秘密鍵で独立した SSH 接続テストを実施します。完全に成功した場合のみローカル設定を鍵認証へ切り替え旧パスワードを削除します。",
  "sshKey.cancelRotate": "交換をキャンセル",
  "sshKey.step1Busy": "公開鍵を配備し、秘密鍵の独立接続テストを実行中...",
  "sshKey.step1SubmitGenerate": "自動生成して鍵ログインを有効化",
  "sshKey.step1SubmitExisting": "公開鍵を配備して鍵ログインを検証",
  "sshKey.errPickKey": "秘密鍵ファイルの選択に失敗：{error}",
  "sshKey.errOpenKeysDir": "鍵フォルダを開けませんでした：{error}",
  "sshKey.errNoExistingKey": "先にローカルの秘密鍵ファイルを選択してください。",
  "sshKey.toastKeyReady": "「{label}」を SSH 秘密鍵認証へ切り替え、接続を確認しました",
  "sshKey.toastPwDisabled":
    "「{label}」の SSH パスワード認証を安全に無効化しました。再点検してスコアを更新してください。",
  "sshKey.toastPwWritten":
    "「{label}」へ SSH 強化設定を書き込みました。ウィザード内の状態通知を確認してください。",

  "sshKey.step2Title": "SSH 秘密鍵ログイン検証ウィンドウ（独立セッション実測）",
  "sshKey.step2Passed": "実測OK ({ms}ms)",
  "sshKey.step2Failed": "接続テスト失敗",
  "sshKey.step2Locked": "ステップ1完了で解放",
  "sshKey.step2Recommend": "テスト推奨",
  "sshKey.step2LockedHint":
    "ステップ1で公開鍵を配備すると、ここで独立した秘密鍵検証ウィンドウを開き、パスワード無しでログインできることを直接確認できます。",
  "sshKey.step2DescLead": "パスワードへフォールバックせず、強制的に ",
  "sshKey.step2DescStrong": "ローカル秘密鍵のみ（publickey）",
  "sshKey.step2DescTail": " で新規独立 SSH セッションを接続テストします。",
  "sshKey.step2Verifying": "独立接続テスト実行中...",
  "sshKey.step2Rerun": "独立テストを再実行",
  "sshKey.step2Open": "SSH ログイン検証ウィンドウを開く",
  "sshKey.step2Latency": "応答 {ms} ms",
  "sshKey.step2RunningCmd":
    "新しい独立秘密鍵セッションを確立し、テストコマンドを実行中...",
  "sshKey.step2Connecting":
    "ローカル秘密鍵を読み込み、独立 SSH セッションを確立中...",
  "sshKey.step2OkBanner":
    "秘密鍵ログインの検証に成功しました！パスワード無しで接続できることを確認済みです。",
  "sshKey.step2FailTitle":
    "秘密鍵ログイン検証に失敗しました（パスワード認証を無効化しないでください）",
  "sshKey.step2FailUnknown": "不明な接続エラー",
  "sshKey.step2MatchedFp": "一致したホスト指紋：{fp}",
  "sshKey.step2QuickLabel": "クイック検証コマンド：",
  "sshKey.quick.identity": "ユーザー権限",
  "sshKey.quick.uptime": "稼働・OS",
  "sshKey.quick.authKeys": "authorized_keys",
  "sshKey.quick.disk": "ルート容量",
  "sshKey.step2CmdPlaceholder":
    "安全なテストコマンド（例：hostname や ls -la）を入力して Enter...",
  "sshKey.step2RunTest": "テスト実行",
  "sshKey.step2CliHint":
    "Windows PowerShell / ターミナルで直接試す場合は下のコマンドをコピー：",
  "sshKey.step2CliCopied": "コマンドをコピー済み",
  "sshKey.step2CliCopy": "SSH コマンドをコピー",

  "sshKey.step3Title": "サーバーの SSH パスワード認証を無効化（総当たり対策）",
  "sshKey.step3DisabledBadge": "パスワード無効（高安全）",
  "sshKey.step3AllowedBadge": "現在パスワード許可中",
  "sshKey.step3OptionalBadge": "任意強化",
  "sshKey.step3LockedHint":
    "ステップ1とステップ2の検証ウィンドウで秘密鍵ログインを確認してから、パスワード無効化をご判断ください。",
  "sshKey.step3DisabledDefault":
    "このサーバーは SSH パスワード認証が無効化されており、外部からのパスワード総当たり攻撃を遮断しています！",
  "sshKey.step3BackupPath": "元設定のバックアップ：{path}",
  "sshKey.step3ReinspectDone":
    "再点検が完了し、セキュリティスコアと診断結果が最新化されました！",
  "sshKey.step3ReinspectHint":
    "右のボタンで新しい秘密鍵による読み取り点検を実行し、安全スコアを更新できます。",
  "sshKey.step3Reinspecting": "読み取り点検中...",
  "sshKey.step3ReinspectAgain": "スコアを再更新",
  "sshKey.step3ReinspectBtn": "今すぐ点検してスコア更新",
  "sshKey.step3ReinspectFailed": "再点検に失敗：{error}",
  "sshKey.step3VerifiedOk":
    "上の検証ウィンドウで秘密鍵ログイン成功を確認済み（{ms} ms）— 安全に続行できます。",
  "sshKey.step3VerifiedFail":
    "直前の秘密鍵検証が失敗しています！ロックアウト防止のためパスワード無効化を一時ロックしました。上で原因を解消し再テストしてください。",
  "sshKey.step3VerifySuggest":
    "パスワードを無効化する前に、ステップ2の「SSH ログイン検証ウィンドウを開く」で一度実測確認することをおすすめします。",
  "sshKey.step3GuardTitle": "4重ロックアウト防止機構（失敗時は秒速自動ロールバック）：",
  "sshKey.step3Guard1":
    "設定変更前に現在の秘密鍵で独立接続の事前チェックを実施",
  "sshKey.step3Guard2":
    "制御セッション #1 を維持したまま /etc/ssh/sshd_config をバックアップし、cloud-init 等の sshd_config.d 上書きにも対応",
  "sshKey.step3Guard3":
    "sshd -t 構文検証と公開鍵認証の有効性を確認後に SSH を安全にリロード",
  "sshKey.step3Guard4":
    "リロード直後に秘密鍵で新規独立セッション #2 を再テスト。異常があれば維持セッション #1 から自動で元設定へ即ロールバック！",
  "sshKey.step3ConfirmCheck":
    "秘密鍵で正常ログインできることを確認し、無効化後は秘密鍵のみ接続可能になること、および .vpsbak 暗号化バックアップで秘密鍵を保管することを理解しました。",
  "sshKey.step3Busy": "バックアップ・設定強化・二重セッション検証中...",
  "sshKey.step3Submit": "安全に SSH パスワード認証を無効化",
  "sshKey.footerNote":
    "秘密鍵は AI へ送信されません。.vpsbak 出力時は別のバックアップ鍵で一括暗号化されます",
  "sshKey.doneClose": "完了して閉じる",
};
