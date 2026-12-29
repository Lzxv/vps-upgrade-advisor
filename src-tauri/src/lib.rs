pub mod crypto_store;
pub mod db;
pub mod db_crypto;
pub mod desktop_io;
pub mod llm_client;
pub mod safety_guard;
pub mod sanitizer;
pub mod ssh_client;
pub mod ssh_key_mgr;

use crate::crypto_store::CryptoStore;
use crate::db::{Database, ExecutionLogRecord, InspectionRecord, LlmSettings, ServerRecord};
use crate::llm_client::LlmDecision;
use crate::safety_guard::GuardEvaluation;
use crate::sanitizer::{RawServerMetrics, SanitizedPayload};
use crate::ssh_client::{SshAuth, SshError, SshTarget};
use serde::{Deserialize, Serialize};
use std::net::IpAddr;
use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard};
use tauri::{Emitter, State};

const LLM_API_KEY_SECRET: &str = "llm_api_key";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSecurityStatus {
    pub backend: String,
    pub vault_unlocked: bool,
    pub vault_initialized: bool,
    pub db_unlocked: bool,
    pub db_initialized: bool,
    pub has_legacy_plaintext: bool,
    pub migrated_servers: usize,
    pub data_dir: String,
    pub ssh_keys_dir: String,
    pub app_language: Option<String>,
}

pub struct AppState {
    pub db: Mutex<Database>,
    pub crypto: Mutex<CryptoStore>,
}

impl AppState {
    pub fn initialize() -> Result<Self, String> {
        let base_dir = dirs::data_local_dir()
            .unwrap_or_else(|| PathBuf::from("."))
            .join("vps-upgrade-advisor")
            .join("data");
        std::fs::create_dir_all(&base_dir).map_err(|e| e.to_string())?;
        let db = Database::open(base_dir.join("app.db")).map_err(|e| e.to_string())?;
        let crypto = CryptoStore::new(&base_dir);
        Ok(Self {
            db: Mutex::new(db),
            crypto: Mutex::new(crypto),
        })
    }

    pub fn lock_db(&self) -> MutexGuard<'_, Database> {
        self.db.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn lock_crypto(&self) -> MutexGuard<'_, CryptoStore> {
        self.crypto.lock().unwrap_or_else(|e| e.into_inner())
    }

    pub fn security_status(&self, migrated_servers: usize) -> AppSecurityStatus {
        let c = self.lock_crypto().status();
        let db = self.lock_db();
        let ssh_keys_dir =
            ssh_key_mgr::default_key_storage_dir(std::path::Path::new(&c.data_dir))
                .display()
                .to_string();
        let app_language = db.get_setting("app_language").ok().flatten();
        AppSecurityStatus {
            backend: c.backend,
            vault_unlocked: c.vault_unlocked,
            vault_initialized: c.vault_initialized,
            db_unlocked: db.is_unlocked(),
            db_initialized: db.is_encryption_initialized(),
            has_legacy_plaintext: db.has_legacy_plaintext_servers(),
            migrated_servers,
            data_dir: c.data_dir,
            ssh_keys_dir,
            app_language,
        }
    }
}

/// Shared helper to gather all server-specific sensitive values (including custom username,
/// provider URL, and the stored SSH password/passphrase) for DLP redaction & leak blocking.
fn collect_server_forbidden_values(server: &ServerRecord, crypto: &CryptoStore) -> Vec<String> {
    let mut out = vec![server.host.clone(), server.label.clone()];
    if sanitizer::is_distinctive_username(&server.username) {
        out.push(server.username.clone());
    }
    if let Some(fp) = server.host_key_fingerprint.as_deref() {
        if !fp.trim().is_empty() {
            out.push(fp.trim().to_string());
        }
    }
    if let Some(kp) = server.private_key_path.as_deref() {
        if !kp.trim().is_empty() {
            out.push(kp.trim().to_string());
        }
    }
    if let Some(purl) = server.provider_url.as_deref() {
        if !purl.trim().is_empty() {
            out.push(purl.trim().to_string());
        }
    }
    if let Ok(Some(secret)) = crypto.get_secret(&server.credential_ref) {
        if !secret.trim().is_empty() {
            out.push(secret);
        }
    }
    out
}

fn load_llm_config(db: &Database, crypto: &CryptoStore) -> Result<(String, String, String), String> {
    let base_url = db
        .get_setting("llm_base_url")
        .map_err(|e| e.to_string())?
        .unwrap_or_default();
    let model = db
        .get_setting("llm_model")
        .map_err(|e| e.to_string())?
        .unwrap_or_default();
    let api_key = if llm_client::is_loopback_endpoint(&base_url) {
        String::new()
    } else {
        crypto
            .get_secret(LLM_API_KEY_SECRET)
            .map_err(|e| e.to_string())?
            .unwrap_or_default()
    };
    Ok((base_url, model, api_key))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerOverview {
    pub server: ServerRecord,
    pub latest_inspection_id: Option<i64>,
    pub latest_sanitized: Option<SanitizedPayload>,
    pub latest_decision: Option<LlmDecision>,
    pub latest_inspected_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AddServerInput {
    pub label: String,
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: String,
    pub auth_type: Option<String>,
    pub private_key_path: Option<String>,
    pub expires_at: Option<String>,
    pub monthly_price: Option<String>,
    pub provider_url: Option<String>,
    pub region_tag: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateServerInput {
    pub id: i64,
    pub label: String,
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: Option<String>,
    #[serde(default)]
    pub clear_passphrase: Option<bool>,
    pub auth_type: Option<String>,
    pub private_key_path: Option<String>,
    pub expires_at: Option<String>,
    pub monthly_price: Option<String>,
    pub provider_url: Option<String>,
    pub region_tag: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportServerItem {
    pub label: String,
    pub host: String,
    pub port: Option<i64>,
    pub username: Option<String>,
    pub auth_type: Option<String>,
    pub private_key_path: Option<String>,
    #[serde(default)]
    pub private_key_filename: Option<String>,
    #[serde(default)]
    pub private_key_pem: Option<String>,
    #[serde(default)]
    pub public_key_pem: Option<String>,
    #[serde(default)]
    pub private_key_passphrase: Option<String>,
    #[serde(default)]
    pub ssh_password: Option<String>,
    #[serde(default)]
    pub host_key_fingerprint: Option<String>,
    pub expires_at: Option<String>,
    pub monthly_price: Option<String>,
    pub provider_url: Option<String>,
    pub region_tag: Option<String>,
}

impl Drop for ImportServerItem {
    fn drop(&mut self) {
        use zeroize::Zeroize;
        if let Some(ref mut s) = self.ssh_password {
            s.zeroize();
        }
        if let Some(ref mut s) = self.private_key_pem {
            s.zeroize();
        }
        if let Some(ref mut s) = self.private_key_passphrase {
            s.zeroize();
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportResult {
    pub imported: usize,
    pub recovered_existing: usize,
    pub duplicates: usize,
    pub invalid: usize,
    pub skipped: usize,
    pub needs_credentials: usize,
    pub restored_keys: usize,
    #[serde(default)]
    pub restored_passwords: usize,
    pub errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportBackupResult {
    pub saved_path: String,
    pub total_servers: usize,
    pub bundled_keys: usize,
    #[serde(default)]
    pub bundled_passwords: usize,
    pub missing_key_labels: Vec<String>,
    #[serde(default)]
    pub missing_password_labels: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DiagnosticResult {
    pub scenario: String,
    pub title: String,
    pub command: String,
    pub exit_code: i32,
    pub output_excerpt: String,
    pub sanitized_output: String,
    pub analysis: Option<crate::llm_client::CommandFollowupAnalysis>,
    pub analysis_error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProbeFeedback {
    pub status: String, // "ok" | "port_unreachable" | "auth_failed" | "needs_credentials" | "needs_fingerprint" | "fingerprint_changed"
    pub message: String,
    pub pending_fingerprint: Option<String>,
    pub expected_fingerprint: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AddServerResult {
    pub server: ServerRecord,
    pub probe: ProbeFeedback,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SetupSshKeyResult {
    pub server: ServerRecord,
    pub private_key_path: String,
    pub public_key_path: Option<String>,
    pub public_key_fingerprint: String,
    pub key_generated: bool,
    pub password_auth_status: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VerifySshKeyResult {
    pub connected: bool,
    pub auth_method: String,
    pub host_fingerprint: String,
    pub private_key_path: String,
    pub ssh_cli_command: String,
    pub latency_ms: u64,
    pub command: String,
    pub exit_code: Option<i32>,
    pub stdout: String,
    pub stderr: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InspectionView {
    pub id: i64,
    pub server_id: i64,
    pub server_label: String,
    pub anon_id: String,
    pub raw_metrics: RawServerMetrics,
    pub sanitized_payload: SanitizedPayload,
    pub llm_decision: Option<LlmDecision>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InspectResponse {
    pub inspection: Option<InspectionView>,
    pub probe: ProbeFeedback,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExecuteCommandResult {
    pub blocked: bool,
    pub force_unlocked: bool,
    pub guard: GuardEvaluation,
    pub exit_code: Option<i32>,
    pub output_excerpt: String,
    pub log_id: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct CommandStreamChunk {
    pub stream_id: String,
    pub chunk: String,
}

fn build_ssh_target(
    server: &ServerRecord,
    crypto: &CryptoStore,
) -> Result<SshTarget, String> {
    let secret = crypto
        .get_secret(&server.credential_ref)
        .map_err(|e| e.to_string())?
        .unwrap_or_default();

    let auth = if server.auth_type == "private_key" {
        let path = server
            .private_key_path
            .clone()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_default();
        if path.is_empty() {
            // Let connect_and_auth or caller report missing credentials cleanly
            SshAuth::Password(String::new())
        } else {
            SshAuth::PrivateKey {
                path,
                passphrase: if secret.is_empty() {
                    None
                } else {
                    Some(secret)
                },
            }
        }
    } else {
        SshAuth::Password(secret)
    };

    Ok(SshTarget {
        host: server.host.clone(),
        port: server.port,
        username: server.username.clone(),
        auth,
        expected_fingerprint: server.host_key_fingerprint.clone(),
    })
}

fn map_ssh_error_to_probe(err: SshError) -> ProbeFeedback {
    match err {
        SshError::PortUnreachable(msg) => ProbeFeedback {
            status: "port_unreachable".to_string(),
            message: format!("端口不通：{msg}"),
            pending_fingerprint: None,
            expected_fingerprint: None,
        },
        SshError::MissingCredentials => ProbeFeedback {
            status: "needs_credentials".to_string(),
            message: "该服务器尚未配置登录密码或私钥路径，请点击卡片「补充密码 / 编辑」填写".to_string(),
            pending_fingerprint: None,
            expected_fingerprint: None,
        },
        SshError::AuthFailed | SshError::KeyLoadFailed(_) => ProbeFeedback {
            status: "auth_failed".to_string(),
            message: format!("密码或密钥认证失败：{err}"),
            pending_fingerprint: None,
            expected_fingerprint: None,
        },
        SshError::NeedsFingerprintConfirmation { fingerprint } => ProbeFeedback {
            status: "needs_fingerprint".to_string(),
            message: "首次连接，请确认该服务器的主机指纹".to_string(),
            pending_fingerprint: Some(fingerprint),
            expected_fingerprint: None,
        },
        SshError::FingerprintChanged { expected, actual } => ProbeFeedback {
            status: "fingerprint_changed".to_string(),
            message: "警告：主机指纹与本地记录不一致，已阻断连接！请核实服务器是否重装或遭遇中间人攻击。".to_string(),
            pending_fingerprint: Some(actual),
            expected_fingerprint: Some(expected),
        },
        SshError::ExecutionFailed(msg) => ProbeFeedback {
            status: "port_unreachable".to_string(),
            message: format!("探测失败：{msg}"),
            pending_fingerprint: None,
            expected_fingerprint: None,
        },
    }
}

fn record_to_inspection_view(
    server: &ServerRecord,
    rec: &InspectionRecord,
) -> Result<InspectionView, String> {
    let raw_metrics: RawServerMetrics =
        serde_json::from_str(&rec.raw_metrics_json).map_err(|e| e.to_string())?;
    let sanitized_payload: SanitizedPayload =
        serde_json::from_str(&rec.sanitized_payload_json).map_err(|e| e.to_string())?;
    let llm_decision: Option<LlmDecision> = match &rec.llm_decision_json {
        Some(j) if !j.trim().is_empty() => Some(serde_json::from_str(j).map_err(|e| e.to_string())?),
        _ => None,
    };
    Ok(InspectionView {
        id: rec.id,
        server_id: rec.server_id,
        server_label: server.label.clone(),
        anon_id: server.anon_id.clone(),
        raw_metrics,
        sanitized_payload,
        llm_decision,
        created_at: rec.created_at.clone(),
    })
}

pub fn validate_ip_address(host: &str) -> Result<String, String> {
    let trimmed = host.trim();
    trimmed
        .parse::<IpAddr>()
        .map(|ip| ip.to_string())
        .map_err(|_| "请输入合法的 IPv4 或 IPv6 地址".to_string())
}

#[tauri::command]
fn get_storage_status(state: State<AppState>) -> AppSecurityStatus {
    state.security_status(0)
}

#[tauri::command]
fn unlock_vault(
    state: State<AppState>,
    master_password: String,
) -> Result<AppSecurityStatus, String> {
    let db_initialized = state.lock_db().is_encryption_initialized();
    let (uses_fallback, upgrading_existing_fallback) = {
        let mut crypto = state.lock_crypto();
        let fallback = crypto.uses_fallback_file();
        let vault_initialized = crypto.status().vault_initialized;
        let upgrading = !db_initialized && fallback && vault_initialized;
        // Validate strength before creating a brand-new vault.enc on fresh setup
        if !db_initialized && !upgrading {
            db_crypto::validate_master_password_strength(&master_password)?;
        }
        if fallback {
            crypto
                .unlock_fallback_vault(&master_password)
                .map_err(|e| e.to_string())?;
        }
        (fallback, upgrading)
    };

    let migrated = match state
        .lock_db()
        .unlock_with_master_password_opts(&master_password, upgrading_existing_fallback)
    {
        Ok(m) => m,
        Err(e) => {
            if uses_fallback {
                state.lock_crypto().lock_fallback_vault();
            }
            return Err(e.to_string());
        }
    };

    Ok(state.security_status(migrated))
}

#[tauri::command]
fn lock_vault(state: State<AppState>) -> AppSecurityStatus {
    state.lock_db().lock();
    state.lock_crypto().lock_fallback_vault();
    state.security_status(0)
}

#[tauri::command]
fn change_master_password(
    state: State<AppState>,
    current_password: String,
    new_password: String,
) -> Result<String, String> {
    db_crypto::validate_master_password_strength(&new_password)?;
    {
        let mut db = state.lock_db();
        db.change_master_password(&current_password, &new_password)
            .map_err(|e| e.to_string())?;
    }
    let fallback_result = {
        let mut crypto = state.lock_crypto();
        if crypto.uses_fallback_file() {
            crypto.rotate_fallback_master_password(&current_password, &new_password)
        } else {
            Ok(())
        }
    };
    if let Err(err) = fallback_result {
        // Roll back DB envelope so vault.enc and SQLite never go out of sync
        let _ = state
            .lock_db()
            .change_master_password(&new_password, &current_password);
        return Err(err.to_string());
    }
    Ok("数据库主密码已更新，下次启动请使用新主密码解锁".to_string())
}

#[tauri::command]
fn list_servers(state: State<AppState>) -> Result<Vec<ServerOverview>, String> {
    let db = state.lock_db();
    let servers = db.list_servers().map_err(|e| e.to_string())?;
    let mut result = Vec::with_capacity(servers.len());
    for server in servers {
        let latest = db
            .get_latest_inspection(server.id)
            .map_err(|e| e.to_string())?;
        let (latest_inspection_id, latest_sanitized, latest_decision, latest_inspected_at) =
            if let Some(insp) = latest {
                let san: Option<SanitizedPayload> =
                    serde_json::from_str(&insp.sanitized_payload_json).ok();
                let dec: Option<LlmDecision> = insp
                    .llm_decision_json
                    .as_deref()
                    .and_then(|s| serde_json::from_str(s).ok());
                (Some(insp.id), san, dec, Some(insp.created_at))
            } else {
                (None, None, None, None)
            };
        result.push(ServerOverview {
            server,
            latest_inspection_id,
            latest_sanitized,
            latest_decision,
            latest_inspected_at,
        });
    }
    Ok(result)
}

fn clean_optional_field(v: &Option<String>) -> Option<String> {
    v.as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned)
}

fn validate_optional_provider_url(v: &Option<String>) -> Result<Option<String>, String> {
    let Some(raw) = clean_optional_field(v) else {
        return Ok(None);
    };
    desktop_io::validate_external_url(&raw)
        .map(Some)
        .map_err(|_| "云厂商控制台链接必须以 https:// 或 http:// 开头".to_string())
}

#[tauri::command]
async fn add_server(
    state: State<'_, AppState>,
    input: AddServerInput,
) -> Result<AddServerResult, String> {
    let label = input.label.trim().to_string();
    if label.is_empty() {
        return Err("服务器备注名不能为空".to_string());
    }
    let host = validate_ip_address(&input.host)?;
    if input.port == 0 {
        return Err("端口必须在 1-65535 之间".to_string());
    }
    let username = if input.username.trim().is_empty() {
        "root".to_string()
    } else {
        input.username.trim().to_string()
    };
    let auth_type = input
        .auth_type
        .as_deref()
        .filter(|s| *s == "private_key")
        .unwrap_or("password")
        .to_string();

    if auth_type == "password" && input.password.is_empty() {
        return Err("密码不能为空".to_string());
    }
    if auth_type == "private_key"
        && input
            .private_key_path
            .as_deref()
            .unwrap_or("")
            .trim()
            .is_empty()
    {
        return Err("请选择或输入私钥文件路径".to_string());
    }
    let purl = validate_optional_provider_url(&input.provider_url)?;

    let (server, target) = {
        let db = state.lock_db();
        db.require_unlocked().map_err(|e| e.to_string())?;
        let anon_id = db.next_anon_id().map_err(|e| e.to_string())?;
        let cred_ref = db_crypto::generate_credential_ref(&anon_id);

        let crypto = state.lock_crypto();
        if !input.password.is_empty() {
            crypto
                .set_secret(&cred_ref, &input.password)
                .map_err(|e| e.to_string())?;
        }

        let key_path = if auth_type == "private_key" {
            clean_optional_field(&input.private_key_path)
        } else {
            None
        };
        let exp = clean_optional_field(&input.expires_at).map(|s| normalize_expiry_date(&s));
        let price = clean_optional_field(&input.monthly_price);
        let rtag = clean_optional_field(&input.region_tag);

        let server = match db.insert_server(
            &label,
            &anon_id,
            &host,
            input.port,
            &username,
            &auth_type,
            key_path.as_deref(),
            &cred_ref,
            exp.as_deref(),
            price.as_deref(),
            purl.as_deref(),
            rtag.as_deref(),
        ) {
            Ok(srv) => srv,
            Err(e) => {
                let _ = crypto.delete_secret(&cred_ref);
                return Err(e.to_string());
            }
        };

        let target = build_ssh_target(&server, &crypto)?;
        (server, target)
    };

    let probe = match ssh_client::probe_connection(&target).await {
        Ok(()) => {
            let _ = state.lock_db().update_server_status(server.id, "online");
            ProbeFeedback {
                status: "ok".to_string(),
                message: "连接成功，已完成只读探活".to_string(),
                pending_fingerprint: None,
                expected_fingerprint: None,
            }
        }
        Err(e) => {
            let fb = map_ssh_error_to_probe(e);
            let _ = state.lock_db().update_server_status(server.id, &fb.status);
            fb
        }
    };

    let updated = state
        .lock_db()
        .get_server(server.id)
        .map_err(|e| e.to_string())?;

    Ok(AddServerResult {
        server: updated,
        probe,
    })
}

#[tauri::command]
async fn update_server(
    state: State<'_, AppState>,
    input: UpdateServerInput,
) -> Result<AddServerResult, String> {
    let label = input.label.trim().to_string();
    if label.is_empty() {
        return Err("服务器备注名不能为空".to_string());
    }
    let host = validate_ip_address(&input.host)?;
    if input.port == 0 {
        return Err("端口必须在 1-65535 之间".to_string());
    }
    let username = if input.username.trim().is_empty() {
        "root".to_string()
    } else {
        input.username.trim().to_string()
    };
    let auth_type = input
        .auth_type
        .as_deref()
        .filter(|s| *s == "private_key")
        .unwrap_or("password")
        .to_string();

    if auth_type == "private_key"
        && input
            .private_key_path
            .as_deref()
            .unwrap_or("")
            .trim()
            .is_empty()
    {
        return Err("请选择或输入私钥文件路径".to_string());
    }
    let purl = validate_optional_provider_url(&input.provider_url)?;

    let (server, target) = {
        let db = state.lock_db();
        let existing = db.get_server(input.id).map_err(|e| e.to_string())?;
        let reset_fp = existing.host != host || existing.port != input.port;
        let auth_type_changed = existing.auth_type != auth_type;
        let supplied_pw = input.password.as_deref().filter(|s| !s.is_empty());
        let clear_passphrase = input.clear_passphrase.unwrap_or(false);

        let crypto = state.lock_crypto();
        // Pre-validate credential requirements BEFORE modifying SQLite or credentials
        if auth_type == "password" && supplied_pw.is_none() {
            if auth_type_changed {
                return Err("切换为密码登录时必须重新输入 SSH 登录密码".to_string());
            }
            let current_pw = crypto
                .get_secret(&existing.credential_ref)
                .map_err(|e| e.to_string())?
                .unwrap_or_default();
            if current_pw.is_empty() {
                return Err("该服务器尚未保存登录密码，请填写 SSH 密码后再保存".to_string());
            }
        }

        let key_path = if auth_type == "private_key" {
            clean_optional_field(&input.private_key_path)
        } else {
            None
        };
        let exp = clean_optional_field(&input.expires_at).map(|s| normalize_expiry_date(&s));
        let price = clean_optional_field(&input.monthly_price);
        let rtag = clean_optional_field(&input.region_tag);

        let server = db
            .update_server(
                input.id,
                &label,
                &host,
                input.port,
                &username,
                &auth_type,
                key_path.as_deref(),
                reset_fp,
                exp.as_deref(),
                price.as_deref(),
                purl.as_deref(),
                rtag.as_deref(),
            )
            .map_err(|e| e.to_string())?;

        // Mutate credentials only AFTER SQLite update succeeded; roll back DB (including prior fingerprint) if writing secret fails
        let rollback_existing = |db: &Database, prev: &ServerRecord| {
            let _ = db.update_server(
                prev.id,
                &prev.label,
                &prev.host,
                prev.port,
                &prev.username,
                &prev.auth_type,
                prev.private_key_path.as_deref(),
                false,
                prev.expires_at.as_deref(),
                prev.monthly_price.as_deref(),
                prev.provider_url.as_deref(),
                prev.region_tag.as_deref(),
            );
            if let Some(fp) = prev.host_key_fingerprint.as_deref() {
                let _ = db.update_server_fingerprint(prev.id, fp);
            }
        };

        if auth_type == "password" {
            if let Some(pw) = supplied_pw {
                if let Err(e) = crypto.set_secret(&existing.credential_ref, pw) {
                    rollback_existing(&db, &existing);
                    return Err(e.to_string());
                }
            }
        } else {
            // Switching from password -> private_key (or explicit clear_passphrase) must wipe
            // any previously stored SSH password so it is never passed as a key passphrase.
            if let Some(passphrase) = supplied_pw {
                if let Err(e) = crypto.set_secret(&existing.credential_ref, passphrase) {
                    rollback_existing(&db, &existing);
                    return Err(e.to_string());
                }
            } else if auth_type_changed || clear_passphrase {
                let _ = crypto.delete_secret(&existing.credential_ref);
            }
        }

        let target = build_ssh_target(&server, &crypto)?;
        (server, target)
    };

    let probe = match ssh_client::probe_connection(&target).await {
        Ok(()) => {
            let _ = state.lock_db().update_server_status(server.id, "online");
            ProbeFeedback {
                status: "ok".to_string(),
                message: "配置已更新并探活成功".to_string(),
                pending_fingerprint: None,
                expected_fingerprint: None,
            }
        }
        Err(e) => {
            let fb = map_ssh_error_to_probe(e);
            let _ = state.lock_db().update_server_status(server.id, &fb.status);
            fb
        }
    };

    let updated = state
        .lock_db()
        .get_server(server.id)
        .map_err(|e| e.to_string())?;

    Ok(AddServerResult {
        server: updated,
        probe,
    })
}

#[tauri::command]
async fn setup_ssh_key_login(
    state: State<'_, AppState>,
    server_id: i64,
    mode: String,
    existing_key_path: Option<String>,
    passphrase: Option<String>,
) -> Result<SetupSshKeyResult, String> {
    let mode_norm = mode.trim().to_ascii_lowercase();
    if mode_norm != "generate" && mode_norm != "existing" {
        return Err("无效的密钥配置模式（仅支持 generate 或 existing）".to_string());
    }
    if mode_norm == "existing"
        && existing_key_path
            .as_deref()
            .map(str::trim)
            .unwrap_or("")
            .is_empty()
    {
        return Err("请先选择一个本地私钥文件".to_string());
    }

    let (server, current_target, data_dir) = {
        let db = state.lock_db();
        db.require_unlocked().map_err(|e| e.to_string())?;
        let server = db.get_server(server_id).map_err(|e| e.to_string())?;
        if server.last_status == "needs_credentials" {
            return Err(
                "该服务器尚未补充当前登录凭据，请先点击卡片「补充密码」后再配置密钥登录"
                    .to_string(),
            );
        }
        if server.host_key_fingerprint.is_none() {
            return Err(
                "请先点击卡片「只读巡检」完成一次连接并确认服务器主机指纹，再开启一键密钥登录"
                    .to_string(),
            );
        }
        let crypto = state.lock_crypto();
        let target = build_ssh_target(&server, &crypto)?;
        let data_dir = crypto.status().data_dir;
        (server, target, data_dir)
    };

    let clean_passphrase: Option<String> = if mode_norm == "generate" {
        passphrase
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(ToOwned::to_owned)
    } else {
        passphrase.filter(|s| !s.is_empty())
    };

    let anon_id = server.anon_id.clone();
    let pass_for_blocking = clean_passphrase.clone();
    let mode_for_blocking = mode_norm.clone();
    let raw_path_for_blocking = existing_key_path.unwrap_or_default();

    let material = tokio::task::spawn_blocking(move || {
        if mode_for_blocking == "existing" {
            ssh_key_mgr::load_existing_keypair(
                &raw_path_for_blocking,
                pass_for_blocking.as_deref(),
                &anon_id,
            )
        } else {
            let key_dir = ssh_key_mgr::default_key_storage_dir(std::path::Path::new(&data_dir));
            ssh_key_mgr::generate_ed25519_keypair(
                &key_dir,
                &anon_id,
                pass_for_blocking.as_deref(),
            )
        }
    })
    .await
    .map_err(|e| format!("密钥准备任务执行异常：{e}"))??;

    // Step A: upload public key to remote ~/.ssh/authorized_keys via existing credentials
    let deploy_outcome =
        match ssh_key_mgr::deploy_public_key_remote(&current_target, &material.public_key_line)
            .await
        {
            Ok(outcome) => outcome,
            Err(e) => {
                ssh_key_mgr::cleanup_generated_key(&material);
                return Err(e);
            }
        };
    let password_auth_status = deploy_outcome.password_auth_status;

    // Step B: open a brand-new independent SSH probe using ONLY the new private key
    let key_path_str = material.private_key_path.to_string_lossy().to_string();
    let key_target = SshTarget {
        host: server.host.clone(),
        port: server.port,
        username: server.username.clone(),
        auth: SshAuth::PrivateKey {
            path: key_path_str.clone(),
            passphrase: clean_passphrase.clone(),
        },
        expected_fingerprint: server.host_key_fingerprint.clone(),
    };

    if let Err(e) = ssh_client::probe_connection(&key_target).await {
        ssh_key_mgr::cleanup_generated_key(&material);
        let extra_hint = if deploy_outcome.home_dir_writable {
            "（检测到远端用户家目录 ~ 对同组或其他用户可写，OpenSSH StrictModes 会因此拒绝公钥登录，可先在服务器执行 chmod 755 ~ 后重试）"
        } else {
            "请检查服务器 /etc/ssh/sshd_config 是否启用 PubkeyAuthentication yes 及用户家目录权限。"
        };
        return Err(format!(
            "公钥已上传至服务器，但使用新私钥独立验证连接失败（{e}）。为避免锁机，本面板已保留原登录方式未做任何切换，{extra_hint}"
        ));
    }

    // Step C: ONLY after independent key-only probe succeeds, switch local encrypted profile & erase old SSH password
    let updated_server = {
        let db = state.lock_db();
        if let Err(e) = db.require_unlocked() {
            ssh_key_mgr::cleanup_generated_key(&material);
            return Err(format!("操作期间本地数据库被锁定，未切换配置：{e}"));
        }
        let fresh = match db.get_server(server_id) {
            Ok(s) => s,
            Err(e) => {
                ssh_key_mgr::cleanup_generated_key(&material);
                return Err(format!("读取服务器记录失败：{e}"));
            }
        };

        let crypto = state.lock_crypto();
        let updated = match db.update_server(
            fresh.id,
            &fresh.label,
            &fresh.host,
            fresh.port,
            &fresh.username,
            "private_key",
            Some(&key_path_str),
            false,
            fresh.expires_at.as_deref(),
            fresh.monthly_price.as_deref(),
            fresh.provider_url.as_deref(),
            fresh.region_tag.as_deref(),
        ) {
            Ok(srv) => srv,
            Err(e) => {
                ssh_key_mgr::cleanup_generated_key(&material);
                return Err(format!("更新本地服务器配置失败：{e}"));
            }
        };

        if let Some(pw) = &clean_passphrase {
            if let Err(e) = crypto.set_secret(&fresh.credential_ref, pw) {
                // Roll back DB auth_type back to previous state so DB and credentials stay consistent
                let _ = db.update_server(
                    fresh.id,
                    &fresh.label,
                    &fresh.host,
                    fresh.port,
                    &fresh.username,
                    &fresh.auth_type,
                    fresh.private_key_path.as_deref(),
                    false,
                    fresh.expires_at.as_deref(),
                    fresh.monthly_price.as_deref(),
                    fresh.provider_url.as_deref(),
                    fresh.region_tag.as_deref(),
                );
                ssh_key_mgr::cleanup_generated_key(&material);
                return Err(format!("保存私钥口令失败：{e}"));
            }
        } else {
            let _ = crypto.delete_secret(&fresh.credential_ref);
        }

        let _ = db.update_server_status(fresh.id, "online");
        let latest_srv = db.get_server(fresh.id).unwrap_or(updated);

        if let Ok(Some(insp)) = db.get_latest_inspection(fresh.id) {
            let log_summary = format!(
                "已{}并验证私钥登录成功，面板已自动切换为私钥认证并清除旧 SSH 密码（公钥指纹：{}）",
                if material.generated {
                    "自动生成独立 Ed25519 密钥"
                } else {
                    "部署已有本地私钥"
                },
                material.fingerprint
            );
            let _ = db.insert_execution_log(
                insp.id,
                "[一键密钥登录] 部署公钥并验证独立私钥连接",
                false,
                false,
                Some(0),
                Some(&log_summary),
            );
        }

        latest_srv
    };

    let msg = if material.generated {
        "已自动生成独立 Ed25519 密钥、写入服务器 authorized_keys 并通过独立私钥验证，面板已切换为私钥登录！"
            .to_string()
    } else {
        "已将所选本地私钥对应的公钥写入服务器并通过独立私钥验证，面板已切换为私钥登录！"
            .to_string()
    };

    Ok(SetupSshKeyResult {
        server: updated_server,
        private_key_path: key_path_str,
        public_key_path: material
            .public_key_path
            .map(|p| p.to_string_lossy().to_string()),
        public_key_fingerprint: material.fingerprint,
        key_generated: material.generated,
        password_auth_status,
        message: msg,
    })
}

#[tauri::command]
async fn disable_ssh_password_auth(
    state: State<'_, AppState>,
    server_id: i64,
) -> Result<ssh_key_mgr::DisablePasswordAuthOutcome, String> {
    let (server, key_target) = {
        let db = state.lock_db();
        db.require_unlocked().map_err(|e| e.to_string())?;
        let server = db.get_server(server_id).map_err(|e| e.to_string())?;
        if server.auth_type != "private_key"
            || server
                .private_key_path
                .as_deref()
                .map(str::trim)
                .unwrap_or("")
                .is_empty()
        {
            return Err(
                "该服务器当前尚未使用私钥登录，请先完成第 1 步「一键配置并验证私钥登录」后再关闭服务器密码登录"
                    .to_string(),
            );
        }
        if server.host_key_fingerprint.is_none() {
            return Err("请先确认服务器主机指纹后再修改远端 SSH 配置".to_string());
        }
        let crypto = state.lock_crypto();
        let target = build_ssh_target(&server, &crypto)?;
        (server, target)
    };

    let outcome = ssh_key_mgr::disable_password_auth_safely(&key_target).await?;

    {
        let db = state.lock_db();
        if db.is_unlocked() {
            let _ = db.update_server_status(server.id, "online");
            if let Ok(Some(insp)) = db.get_latest_inspection(server.id) {
                let summary = format!(
                    "已安全关闭 SSH 密码登录（模式：{}，生效状态：PasswordAuthentication={}，备份：{}）",
                    outcome.config_mode,
                    outcome.effective_password_auth,
                    outcome.backup_path.as_deref().unwrap_or("无")
                );
                let _ = db.insert_execution_log(
                    insp.id,
                    "[一键安全加固] 关闭服务器 SSH 密码登录（含双会话验证与自动回滚保护）",
                    false,
                    false,
                    Some(0),
                    Some(&summary),
                );
            }
        }
    }

    Ok(outcome)
}

const DEFAULT_VERIFY_KEY_CMD: &str = r#"echo "USER=$(whoami) UID=$(id -u) HOST=$(hostname -s 2>/dev/null || hostname) OS=$(uname -sr)" && echo "AUTH_METHOD=publickey_only_verified" && ls -ld ~/.ssh ~/.ssh/authorized_keys 2>/dev/null || true"#;

#[tauri::command]
async fn verify_ssh_key_login(
    state: State<'_, AppState>,
    server_id: i64,
    test_command: Option<String>,
) -> Result<VerifySshKeyResult, String> {
    let cmd = test_command
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(DEFAULT_VERIFY_KEY_CMD)
        .to_string();
    let is_custom_cmd = cmd != DEFAULT_VERIFY_KEY_CMD;

    if is_custom_cmd {
        let guard = safety_guard::evaluate_command(&cmd);
        if guard.blocked || guard.risk_level != "safe" {
            return Err(format!(
                "验证窗口仅允许执行安全只读验证命令，已拦截：{}",
                guard.reasons.join("；")
            ));
        }
    }

    let (server, key_target, key_path_str, fp_str) = {
        let db = state.lock_db();
        db.require_unlocked().map_err(|e| e.to_string())?;
        let server = db.get_server(server_id).map_err(|e| e.to_string())?;
        if server.auth_type != "private_key"
            || server
                .private_key_path
                .as_deref()
                .map(str::trim)
                .unwrap_or("")
                .is_empty()
        {
            return Err("该服务器尚未配置私钥登录，请先完成第 1 步配置密钥后再进行验证".to_string());
        }
        let Some(fp) = server.host_key_fingerprint.clone() else {
            return Err("请先确认该服务器的主机指纹后再进行私钥登录验证".to_string());
        };
        let key_path = server.private_key_path.clone().unwrap_or_default();
        let crypto = state.lock_crypto();
        let target = build_ssh_target(&server, &crypto)?;
        (server, target, key_path, fp)
    };

    let resolved_key_path = ssh_client::resolve_private_key_path(&key_path_str);
    // OpenSSH CLI accepts bare IPv6 in `user@host` (brackets `[...]` would fail hostname lookup);
    // `-o IdentitiesOnly=yes -o PreferredAuthentications=publickey` ensures genuine key-only verification.
    let ssh_cli_command = format!(
        "ssh -i \"{}\" -o IdentitiesOnly=yes -o PreferredAuthentications=publickey -p {} {}@{}",
        resolved_key_path.display(),
        server.port,
        server.username,
        server.host
    );

    let started = std::time::Instant::now();
    match ssh_client::run_command(&key_target, &cmd, 15).await {
        Ok(out) => {
            let latency_ms = started.elapsed().as_millis() as u64;
            let stdout: String = out.stdout.chars().take(4000).collect();
            let stderr: String = out.stderr.chars().take(2000).collect();
            {
                let db = state.lock_db();
                let _ = db.update_server_status(server.id, "online");
                if is_custom_cmd {
                    if let Ok(Some(insp)) = db.get_latest_inspection(server.id) {
                        let excerpt = if stderr.is_empty() {
                            stdout.clone()
                        } else {
                            format!("{stdout}\n[stderr]\n{stderr}")
                        };
                        let _ = db.insert_execution_log(
                            insp.id,
                            &format!("[SSH密钥验证窗口] {cmd}"),
                            false,
                            false,
                            Some(out.exit_code),
                            Some(&excerpt),
                        );
                    }
                }
            }
            Ok(VerifySshKeyResult {
                connected: true,
                auth_method: "publickey".to_string(),
                host_fingerprint: fp_str,
                private_key_path: key_path_str,
                ssh_cli_command,
                latency_ms,
                command: cmd,
                exit_code: Some(out.exit_code),
                stdout,
                stderr,
                error: None,
            })
        }
        Err(e) => {
            let latency_ms = started.elapsed().as_millis() as u64;
            let err_msg = e.to_string();
            if is_custom_cmd {
                let db = state.lock_db();
                if let Ok(Some(insp)) = db.get_latest_inspection(server.id) {
                    let _ = db.insert_execution_log(
                        insp.id,
                        &format!("[SSH密钥验证窗口] {cmd}"),
                        false,
                        false,
                        None,
                        Some(&err_msg),
                    );
                }
            }
            Ok(VerifySshKeyResult {
                connected: false,
                auth_method: "publickey".to_string(),
                host_fingerprint: fp_str,
                private_key_path: key_path_str,
                ssh_cli_command,
                latency_ms,
                command: cmd,
                exit_code: None,
                stdout: String::new(),
                stderr: String::new(),
                error: Some(err_msg),
            })
        }
    }
}

/// Normalize common Excel/locale date strings (e.g. `2027/1/5`, `2027.01.05`, `2027/1/5 0:00`)
/// into canonical `YYYY-MM-DD` so `<input type="date">` and expiry countdown work reliably.
pub fn normalize_expiry_date(raw: &str) -> String {
    let trimmed = raw.trim();
    let date_part = trimmed.split([' ', 'T']).next().unwrap_or(trimmed);
    let parts: Vec<&str> = date_part.split(['-', '/', '.']).collect();
    if parts.len() == 3 {
        if let (Ok(y), Ok(m), Ok(d)) = (
            parts[0].parse::<u32>(),
            parts[1].parse::<u32>(),
            parts[2].parse::<u32>(),
        ) {
            if (1970..=2199).contains(&y) && (1..=12).contains(&m) && (1..=31).contains(&d) {
                return format!("{y:04}-{m:02}-{d:02}");
            }
        }
    }
    trimmed.to_string()
}

pub fn import_servers_into_db(
    db: &Database,
    crypto: Option<&CryptoStore>,
    key_dir: Option<&std::path::Path>,
    items: Vec<ImportServerItem>,
) -> Result<ImportResult, String> {
    let existing = db.list_servers().map_err(|e| e.to_string())?;
    let mut existing_by_addr: std::collections::HashMap<(String, u16), ServerRecord> = existing
        .into_iter()
        .map(|s| ((s.host.clone(), s.port), s))
        .collect();

    let mut imported = 0usize;
    let mut recovered_existing = 0usize;
    let mut duplicates = 0usize;
    let mut invalid = 0usize;
    let mut needs_credentials = 0usize;
    let mut restored_keys = 0usize;
    let mut restored_passwords = 0usize;
    let mut errors = Vec::new();

    for (idx, item) in items.into_iter().enumerate() {
        let label = item.label.trim().to_string();
        if label.is_empty() {
            errors.push(format!("第 {} 条记录缺少备注名，已跳过", idx + 1));
            invalid += 1;
            continue;
        }
        let host = match validate_ip_address(&item.host) {
            Ok(h) => h,
            Err(_) => {
                errors.push(format!(
                    "「{}」IP 格式无效（{}），已跳过",
                    label,
                    if item.host.trim().is_empty() {
                        "为空"
                    } else {
                        item.host.trim()
                    }
                ));
                invalid += 1;
                continue;
            }
        };
        let port: u16 = match item.port {
            None => 22,
            Some(p) if (1..=65535).contains(&p) => p as u16,
            Some(bad) => {
                errors.push(format!(
                    "「{}」端口无效（{}，须在 1-65535 之间），已跳过",
                    label, bad
                ));
                invalid += 1;
                continue;
            }
        };

        let auth_type = item
            .auth_type
            .as_deref()
            .filter(|s| *s == "private_key")
            .unwrap_or("password")
            .to_string();

        // Disaster-recovery path: when importing an authenticated encrypted `.vpsbak` backup
        // (`key_dir.is_some()`), if `(host, port)` already exists locally but is missing its
        // private key file or is marked `needs_credentials`, automatically restore the bundled key or password in-place!
        if let Some(existing_srv) = existing_by_addr.get(&(host.clone(), port)).cloned() {
            let existing_missing_key = existing_srv.last_status == "needs_credentials"
                || (existing_srv.auth_type == "private_key"
                    && existing_srv
                        .private_key_path
                        .as_deref()
                        .map(|p| !ssh_client::resolve_private_key_path(p).is_file())
                        .unwrap_or(true));
            if existing_missing_key && auth_type == "private_key" {
                if let (Some(pem), Some(dir)) = (
                    item.private_key_pem
                        .as_deref()
                        .filter(|s| !s.trim().is_empty()),
                    key_dir,
                ) {
                    let pass_opt = item
                        .private_key_passphrase
                        .as_deref()
                        .filter(|s| !s.is_empty());
                    match ssh_key_mgr::restore_private_key_from_backup(
                        dir,
                        item.private_key_filename
                            .as_deref()
                            .or(item.private_key_path.as_deref()),
                        &existing_srv.anon_id,
                        pem,
                        item.public_key_pem.as_deref(),
                        pass_opt,
                    ) {
                        Ok(restored_path) => {
                            let path_str = restored_path.to_string_lossy().to_string();
                            let mut still_needs_pass =
                                russh_keys::load_secret_key(&restored_path, pass_opt).is_err();
                            // Update DB first so crypto secrets are never mutated if DB update fails
                            if let Ok(mut updated) = db.update_server(
                                existing_srv.id,
                                &existing_srv.label,
                                &existing_srv.host,
                                existing_srv.port,
                                &existing_srv.username,
                                "private_key",
                                Some(&path_str),
                                false,
                                existing_srv.expires_at.as_deref(),
                                existing_srv.monthly_price.as_deref(),
                                existing_srv.provider_url.as_deref(),
                                existing_srv.region_tag.as_deref(),
                            ) {
                                if let Some(c) = crypto {
                                    if let Some(pw) = pass_opt {
                                        if let Err(e) =
                                            c.set_secret(&existing_srv.credential_ref, pw)
                                        {
                                            errors.push(format!(
                                                "「{}」的私钥口令恢复写入失败（{}），请手动编辑补充口令",
                                                existing_srv.label, e
                                            ));
                                            still_needs_pass = true;
                                        }
                                    } else {
                                        let _ = c.delete_secret(&existing_srv.credential_ref);
                                    }
                                }
                                if existing_srv.host_key_fingerprint.is_none() {
                                    if let Some(fp) = clean_optional_field(&item.host_key_fingerprint)
                                    {
                                        if fp.starts_with("SHA256:") && fp.len() > 10 {
                                            let _ = db.update_server_fingerprint(updated.id, &fp);
                                            updated.host_key_fingerprint = Some(fp);
                                        }
                                    }
                                }
                                let next_status = if still_needs_pass {
                                    needs_credentials += 1;
                                    "needs_credentials"
                                } else {
                                    "unknown"
                                };
                                let _ = db.update_server_status(updated.id, next_status);
                                updated.last_status = next_status.to_string();
                                existing_by_addr.insert((host.clone(), port), updated);
                                restored_keys += 1;
                                recovered_existing += 1;
                                continue;
                            }
                        }
                        Err(e) => {
                            errors.push(format!(
                                "「{}」已有记录的私钥恢复失败（{}）",
                                existing_srv.label, e
                            ));
                        }
                    }
                }
            } else if auth_type == "password" && key_dir.is_some() {
                let existing_missing_password = existing_srv.last_status == "needs_credentials"
                    || (existing_srv.auth_type == "password"
                        && crypto
                            .and_then(|c| c.get_secret(&existing_srv.credential_ref).ok().flatten())
                            .map(|s| s.is_empty())
                            .unwrap_or(true));
                if existing_missing_password {
                    if let (Some(c), Some(pw)) = (
                        crypto,
                        item.ssh_password.as_deref().filter(|s| !s.is_empty()),
                    ) {
                        // Update DB first (switches auth_type to "password" & clears stale key path if needed)
                        if let Ok(mut updated) = db.update_server(
                            existing_srv.id,
                            &existing_srv.label,
                            &existing_srv.host,
                            existing_srv.port,
                            &existing_srv.username,
                            "password",
                            None,
                            false,
                            existing_srv.expires_at.as_deref(),
                            existing_srv.monthly_price.as_deref(),
                            existing_srv.provider_url.as_deref(),
                            existing_srv.region_tag.as_deref(),
                        ) {
                            match c.set_secret(&existing_srv.credential_ref, pw) {
                                Ok(()) => {
                                    if updated.host_key_fingerprint.is_none() {
                                        if let Some(fp) =
                                            clean_optional_field(&item.host_key_fingerprint)
                                        {
                                            if fp.starts_with("SHA256:") && fp.len() > 10 {
                                                let _ = db.update_server_fingerprint(updated.id, &fp);
                                                updated.host_key_fingerprint = Some(fp);
                                            }
                                        }
                                    }
                                    let _ = db.update_server_status(updated.id, "unknown");
                                    updated.last_status = "unknown".to_string();
                                    existing_by_addr.insert((host.clone(), port), updated);
                                    restored_passwords += 1;
                                    recovered_existing += 1;
                                    continue;
                                }
                                Err(e) => {
                                    errors.push(format!(
                                        "「{}」的 SSH 密码恢复写入失败（{}），请手动编辑补充密码",
                                        existing_srv.label, e
                                    ));
                                }
                            }
                        }
                    }
                }
            }
            duplicates += 1;
            continue;
        }

        let username = item
            .username
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or("root")
            .to_string();

        let anon_id = db.next_anon_id().map_err(|e| e.to_string())?;
        let cred_ref = db_crypto::generate_credential_ref(&anon_id);

        let mut key_path = if auth_type == "private_key" {
            clean_optional_field(&item.private_key_path)
        } else {
            None
        };
        let mut key_needs_passphrase = false;
        let mut restored_passphrase: Option<String> = None;

        if auth_type == "private_key" {
            if let (Some(pem), Some(dir)) = (
                item.private_key_pem
                    .as_deref()
                    .filter(|s| !s.trim().is_empty()),
                key_dir,
            ) {
                let pass_opt = item
                    .private_key_passphrase
                    .as_deref()
                    .filter(|s| !s.is_empty());
                match ssh_key_mgr::restore_private_key_from_backup(
                    dir,
                    item.private_key_filename
                        .as_deref()
                        .or(item.private_key_path.as_deref()),
                    &anon_id,
                    pem,
                    item.public_key_pem.as_deref(),
                    pass_opt,
                ) {
                    Ok(restored_path) => {
                        let path_str = restored_path.to_string_lossy().to_string();
                        if russh_keys::load_secret_key(&restored_path, pass_opt).is_err() {
                            key_needs_passphrase = true;
                        }
                        if let Some(pw) = pass_opt {
                            restored_passphrase = Some(pw.to_string());
                        }
                        key_path = Some(path_str);
                        restored_keys += 1;
                    }
                    Err(e) => {
                        errors.push(format!(
                            "「{}」附带的 SSH 私钥还原失败（{}），已导入记录但标记为待补充凭据",
                            label, e
                        ));
                    }
                }
            }
        }

        let exp = clean_optional_field(&item.expires_at).map(|s| normalize_expiry_date(&s));
        let price = clean_optional_field(&item.monthly_price);
        let purl = clean_optional_field(&item.provider_url)
            .and_then(|u| desktop_io::validate_external_url(&u).ok());
        let rtag = clean_optional_field(&item.region_tag);

        let mut inserted = db
            .insert_server(
                &label,
                &anon_id,
                &host,
                port,
                &username,
                &auth_type,
                key_path.as_deref(),
                &cred_ref,
                exp.as_deref(),
                price.as_deref(),
                purl.as_deref(),
                rtag.as_deref(),
            )
            .map_err(|e| e.to_string())?;

        let mut password_restored = false;
        if auth_type == "password" && key_dir.is_some() {
            if let (Some(c), Some(pw)) = (
                crypto,
                item.ssh_password.as_deref().filter(|s| !s.is_empty()),
            ) {
                match c.set_secret(&cred_ref, pw) {
                    Ok(()) => {
                        password_restored = true;
                        restored_passwords += 1;
                    }
                    Err(e) => {
                        errors.push(format!(
                            "「{}」的 SSH 密码写入本地凭据库失败（{}），请手动编辑补充密码",
                            label, e
                        ));
                    }
                }
            }
        } else if let (Some(c), Some(pw)) = (crypto, restored_passphrase.as_deref()) {
            if let Err(e) = c.set_secret(&cred_ref, pw) {
                errors.push(format!(
                    "「{}」的私钥口令写入本地凭据库失败（{}），请手动编辑补充口令",
                    label, e
                ));
                key_needs_passphrase = true;
            }
        }

        // Restore verified TOFU fingerprint when importing from a JSON / .vpsbak backup
        if let Some(fp) = clean_optional_field(&item.host_key_fingerprint) {
            if fp.starts_with("SHA256:") && fp.len() > 10 {
                let _ = db.update_server_fingerprint(inserted.id, &fp);
                inserted.host_key_fingerprint = Some(fp);
            }
        }

        // Mark as `needs_credentials` when a password server had no bundled password
        // (e.g. legacy CSV/JSON or pre-v0.8.1 backup) or a private-key server is missing its key/passphrase.
        let missing_local_key = auth_type == "private_key"
            && (key_needs_passphrase
                || key_path
                    .as_deref()
                    .map(|p| !ssh_client::resolve_private_key_path(p).is_file())
                    .unwrap_or(true));
        if (auth_type == "password" && !password_restored) || missing_local_key {
            let _ = db.update_server_status(inserted.id, "needs_credentials");
            inserted.last_status = "needs_credentials".to_string();
            needs_credentials += 1;
        }

        existing_by_addr.insert((host, port), inserted);
        imported += 1;
    }

    Ok(ImportResult {
        imported,
        recovered_existing,
        duplicates,
        invalid,
        skipped: duplicates + invalid,
        needs_credentials,
        restored_keys,
        restored_passwords,
        errors,
    })
}

#[tauri::command]
fn import_servers(
    state: State<AppState>,
    items: Vec<ImportServerItem>,
) -> Result<ImportResult, String> {
    let db = state.lock_db();
    // Unencrypted JSON/CSV imports NEVER write private key material or passphrases to disk.
    import_servers_into_db(&db, None, None, items)
}

#[tauri::command]
async fn confirm_fingerprint(
    state: State<'_, AppState>,
    server_id: i64,
    fingerprint: String,
) -> Result<AddServerResult, String> {
    let target = {
        let db = state.lock_db();
        db.update_server_fingerprint(server_id, fingerprint.trim())
            .map_err(|e| e.to_string())?;
        let server = db.get_server(server_id).map_err(|e| e.to_string())?;
        let crypto = state.lock_crypto();
        build_ssh_target(&server, &crypto)?
    };

    let probe = match ssh_client::probe_connection(&target).await {
        Ok(()) => {
            let _ = state.lock_db().update_server_status(server_id, "online");
            ProbeFeedback {
                status: "ok".to_string(),
                message: "指纹已保存并验证通过，服务器在线".to_string(),
                pending_fingerprint: None,
                expected_fingerprint: None,
            }
        }
        Err(e) => {
            let fb = map_ssh_error_to_probe(e);
            let _ = state.lock_db().update_server_status(server_id, &fb.status);
            fb
        }
    };

    let updated = state
        .lock_db()
        .get_server(server_id)
        .map_err(|e| e.to_string())?;

    Ok(AddServerResult {
        server: updated,
        probe,
    })
}

#[tauri::command]
fn delete_server(state: State<AppState>, server_id: i64) -> Result<(), String> {
    let deleted = state
        .lock_db()
        .delete_server(server_id)
        .map_err(|e| e.to_string())?;
    let _ = state.lock_crypto().delete_secret(&deleted.credential_ref);
    Ok(())
}

#[tauri::command]
async fn inspect_server(
    state: State<'_, AppState>,
    server_id: i64,
) -> Result<InspectResponse, String> {
    let (server, target) = {
        let db = state.lock_db();
        let server = db.get_server(server_id).map_err(|e| e.to_string())?;
        let crypto = state.lock_crypto();
        let target = build_ssh_target(&server, &crypto)?;
        (server, target)
    };

    match ssh_client::collect_server_metrics(&target).await {
        Ok(raw_metrics) => {
            let sanitized = sanitizer::build_sanitized_payload_with_port_flag(
                &server.anon_id,
                &raw_metrics,
                server.port == 22,
            );
            let raw_json = serde_json::to_string(&raw_metrics).map_err(|e| e.to_string())?;
            let sanitized_json =
                serde_json::to_string_pretty(&sanitized).map_err(|e| e.to_string())?;

            let rec = {
                let db = state.lock_db();
                db.update_server_status(server.id, "online")
                    .map_err(|e| e.to_string())?;
                let rec = db
                    .insert_inspection(server.id, &raw_json, &sanitized_json, None)
                    .map_err(|e| e.to_string())?;
                let _ = db.prune_old_records(50, 300);
                rec
            };

            let view = record_to_inspection_view(&server, &rec)?;
            Ok(InspectResponse {
                inspection: Some(view),
                probe: ProbeFeedback {
                    status: "ok".to_string(),
                    message: "只读巡检完成".to_string(),
                    pending_fingerprint: None,
                    expected_fingerprint: None,
                },
            })
        }
        Err(e) => {
            let fb = map_ssh_error_to_probe(e);
            let _ = state.lock_db().update_server_status(server.id, &fb.status);
            Ok(InspectResponse {
                inspection: None,
                probe: fb,
            })
        }
    }
}

#[tauri::command]
fn get_latest_inspection(
    state: State<AppState>,
    server_id: i64,
) -> Result<Option<InspectionView>, String> {
    let db = state.lock_db();
    let server = db.get_server(server_id).map_err(|e| e.to_string())?;
    let Some(rec) = db
        .get_latest_inspection(server_id)
        .map_err(|e| e.to_string())?
    else {
        return Ok(None);
    };
    Ok(Some(record_to_inspection_view(&server, &rec)?))
}

#[tauri::command]
async fn analyze_inspection(
    state: State<'_, AppState>,
    inspection_id: i64,
) -> Result<InspectionView, String> {
    let (server, rec, sanitized, base_url, model, api_key, forbidden_owned, app_language) = {
        let db = state.lock_db();
        let rec = db.get_inspection(inspection_id).map_err(|e| e.to_string())?;
        let server = db.get_server(rec.server_id).map_err(|e| e.to_string())?;
        let sanitized: SanitizedPayload =
            serde_json::from_str(&rec.sanitized_payload_json).map_err(|e| e.to_string())?;
        let crypto = state.lock_crypto();
        let (base_url, model, api_key) = load_llm_config(&db, &crypto)?;
        let forbidden_owned = collect_server_forbidden_values(&server, &crypto);
        let app_language = db
            .get_setting("app_language")
            .ok()
            .flatten()
            .unwrap_or_else(|| "zh-CN".to_string());
        (
            server,
            rec,
            sanitized,
            base_url,
            model,
            api_key,
            forbidden_owned,
            app_language,
        )
    };

    let forbidden: Vec<&str> = forbidden_owned.iter().map(String::as_str).collect();
    let payload_json = serde_json::to_string(&sanitized).map_err(|e| e.to_string())?;
    sanitizer::assert_no_sensitive_leak(&payload_json, &forbidden)?;

    let decision = llm_client::request_upgrade_decision(
        &base_url,
        &api_key,
        &model,
        &sanitized,
        &app_language,
    )
    .await
    .map_err(|e| e.to_string())?;
    let decision_json = serde_json::to_string_pretty(&decision).map_err(|e| e.to_string())?;

    let updated_rec = {
        let db = state.lock_db();
        db.update_inspection_decision(rec.id, &decision_json)
            .map_err(|e| e.to_string())?;
        db.get_inspection(rec.id).map_err(|e| e.to_string())?
    };

    record_to_inspection_view(&server, &updated_rec)
}

#[tauri::command]
fn evaluate_command_risk(command: String) -> GuardEvaluation {
    safety_guard::evaluate_command(&command)
}

#[tauri::command]
async fn execute_suggested_command(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    inspection_id: i64,
    command: String,
    force_unlock: bool,
    stream_id: Option<String>,
) -> Result<ExecuteCommandResult, String> {
    state
        .lock_db()
        .require_unlocked()
        .map_err(|e| e.to_string())?;

    let guard = safety_guard::evaluate_command(&command);
    if guard.blocked && !force_unlock {
        let log = state
            .lock_db()
            .insert_execution_log(
                inspection_id,
                &command,
                true,
                false,
                None,
                Some(&guard.reasons.join("；")),
            )
            .map_err(|e| e.to_string())?;
        return Ok(ExecuteCommandResult {
            blocked: true,
            force_unlocked: false,
            guard,
            exit_code: None,
            output_excerpt: "命中本地高危命令拦截规则，已阻断执行。如确需执行，请先显式解锁。".to_string(),
            log_id: log.id,
        });
    }

    let was_force_unlocked = guard.blocked && force_unlock;

    let target = {
        let db = state.lock_db();
        let rec = db.get_inspection(inspection_id).map_err(|e| e.to_string())?;
        let server = db.get_server(rec.server_id).map_err(|e| e.to_string())?;
        let crypto = state.lock_crypto();
        build_ssh_target(&server, &crypto)?
    };

    let prepared_cmd = ssh_client::prepare_noninteractive_command(&command);
    let stream_key = stream_id.unwrap_or_default();

    let out = ssh_client::run_command_streaming(&target, &prepared_cmd, 300, |chunk| {
        if !stream_key.is_empty() {
            let _ = app.emit(
                "command-output-chunk",
                CommandStreamChunk {
                    stream_id: stream_key.clone(),
                    chunk: chunk.to_string(),
                },
            );
        }
    })
    .await
    .map_err(|e| e.to_string())?;

    let combined = if out.stderr.trim().is_empty() {
        out.stdout
    } else if out.stdout.trim().is_empty() {
        out.stderr
    } else {
        format!("{}\n--- stderr ---\n{}", out.stdout, out.stderr)
    };
    let excerpt: String = combined.chars().take(4000).collect();

    let log = state
        .lock_db()
        .insert_execution_log(
            inspection_id,
            &command,
            false,
            was_force_unlocked,
            Some(out.exit_code),
            Some(&excerpt),
        )
        .map_err(|e| e.to_string())?;

    Ok(ExecuteCommandResult {
        blocked: false,
        force_unlocked: was_force_unlocked,
        guard,
        exit_code: Some(out.exit_code),
        output_excerpt: excerpt,
        log_id: log.id,
    })
}

#[tauri::command]
fn list_execution_logs(
    state: State<AppState>,
    limit: Option<i64>,
) -> Result<Vec<ExecutionLogRecord>, String> {
    state
        .lock_db()
        .list_execution_logs(limit.unwrap_or(100))
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn get_llm_settings(state: State<AppState>) -> Result<LlmSettings, String> {
    let db = state.lock_db();
    db.require_unlocked().map_err(|e| e.to_string())?;
    let base_url = db
        .get_setting("llm_base_url")
        .map_err(|e| e.to_string())?
        .unwrap_or_else(|| "https://api.openai.com/v1".to_string());
    let model = db
        .get_setting("llm_model")
        .map_err(|e| e.to_string())?
        .unwrap_or_else(|| "gpt-4o-mini".to_string());
    let has_api_key = state
        .lock_crypto()
        .get_secret(LLM_API_KEY_SECRET)
        .ok()
        .flatten()
        .map(|s| !s.trim().is_empty())
        .unwrap_or(false);

    Ok(LlmSettings {
        base_url,
        model,
        has_api_key,
    })
}

#[tauri::command]
fn save_llm_settings(
    state: State<AppState>,
    base_url: String,
    model: String,
    api_key: Option<String>,
) -> Result<LlmSettings, String> {
    llm_client::validate_endpoint_config(&base_url, &model).map_err(|e| e.to_string())?;
    {
        let db = state.lock_db();
        db.require_unlocked().map_err(|e| e.to_string())?;
        db.set_setting("llm_base_url", base_url.trim())
            .map_err(|e| e.to_string())?;
        db.set_setting("llm_model", model.trim())
            .map_err(|e| e.to_string())?;
    }
    if let Some(key) = api_key {
        if !key.trim().is_empty() {
            state
                .lock_crypto()
                .set_secret(LLM_API_KEY_SECRET, key.trim())
                .map_err(|e| e.to_string())?;
        }
    }
    get_llm_settings(state)
}

#[tauri::command]
async fn test_llm_settings(
    state: State<'_, AppState>,
    base_url: String,
    model: String,
    api_key: Option<String>,
) -> Result<String, String> {
    state
        .lock_db()
        .require_unlocked()
        .map_err(|e| e.to_string())?;
    let effective_key = match api_key {
        Some(k) if !k.trim().is_empty() => k,
        _ if llm_client::is_loopback_endpoint(&base_url) => String::new(),
        _ => state
            .lock_crypto()
            .get_secret(LLM_API_KEY_SECRET)
            .map_err(|e| e.to_string())?
            .unwrap_or_default(),
    };
    llm_client::test_llm_connection(&base_url, &effective_key, &model)
        .await
        .map_err(|e| e.to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommandFollowupResponse {
    pub analysis: crate::llm_client::CommandFollowupAnalysis,
    pub sanitized_output: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportServerItem {
    pub label: String,
    pub anon_id: String,
    pub host: String,
    pub port: u16,
    pub username: String,
    pub auth_type: String,
    pub private_key_path: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub private_key_filename: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub private_key_pem: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub public_key_pem: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub private_key_passphrase: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ssh_password: Option<String>,
    pub host_key_fingerprint: Option<String>,
    pub last_status: String,
    pub last_checked_at: Option<String>,
    pub created_at: String,
    pub expires_at: Option<String>,
    pub monthly_price: Option<String>,
    pub provider_url: Option<String>,
    pub region_tag: Option<String>,
}

impl Drop for ExportServerItem {
    fn drop(&mut self) {
        use zeroize::Zeroize;
        if let Some(ref mut s) = self.ssh_password {
            s.zeroize();
        }
        if let Some(ref mut s) = self.private_key_pem {
            s.zeroize();
        }
        if let Some(ref mut s) = self.private_key_passphrase {
            s.zeroize();
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportInspectionItem {
    pub id: i64,
    pub server_label: Option<String>,
    pub anon_id: Option<String>,
    pub sanitized_payload: Option<SanitizedPayload>,
    pub llm_decision: Option<LlmDecision>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportBundle {
    pub exported_at: String,
    pub app_version: String,
    pub security_note: String,
    pub servers: Vec<ExportServerItem>,
    pub inspections: Vec<ExportInspectionItem>,
    pub execution_logs: Vec<ExecutionLogRecord>,
}

#[tauri::command]
async fn analyze_command_output(
    state: State<'_, AppState>,
    inspection_id: i64,
    command: String,
    exit_code: Option<i32>,
    output_excerpt: String,
) -> Result<CommandFollowupResponse, String> {
    let (sanitized, base_url, model, api_key, forbidden_owned, app_language) = {
        let db = state.lock_db();
        let rec = db.get_inspection(inspection_id).map_err(|e| e.to_string())?;
        let server = db.get_server(rec.server_id).map_err(|e| e.to_string())?;
        let sanitized: SanitizedPayload =
            serde_json::from_str(&rec.sanitized_payload_json).map_err(|e| e.to_string())?;
        let crypto = state.lock_crypto();
        let (base_url, model, api_key) = load_llm_config(&db, &crypto)?;
        let forbidden_owned = collect_server_forbidden_values(&server, &crypto);
        let app_language = db
            .get_setting("app_language")
            .ok()
            .flatten()
            .unwrap_or_else(|| "zh-CN".to_string());
        (
            sanitized,
            base_url,
            model,
            api_key,
            forbidden_owned,
            app_language,
        )
    };

    let forbidden: Vec<&str> = forbidden_owned.iter().map(String::as_str).collect();
    let sanitized_command = sanitizer::sanitize_command_output(&command, &forbidden);
    let sanitized_output = sanitizer::sanitize_command_output(&output_excerpt, &forbidden);
    let payload_json = serde_json::to_string(&sanitized).map_err(|e| e.to_string())?;
    sanitizer::assert_no_sensitive_leak(&payload_json, &forbidden)?;
    sanitizer::assert_no_sensitive_leak(&sanitized_command, &forbidden)?;
    sanitizer::assert_no_sensitive_leak(&sanitized_output, &forbidden)?;

    let analysis = llm_client::request_command_followup(
        &base_url,
        &api_key,
        &model,
        &sanitized,
        &sanitized_command,
        exit_code,
        &sanitized_output,
        &app_language,
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(CommandFollowupResponse {
        analysis,
        sanitized_output,
    })
}

#[tauri::command]
async fn run_diagnostic_scenario(
    state: State<'_, AppState>,
    inspection_id: i64,
    scenario: String,
) -> Result<DiagnosticResult, String> {
    let (title, command) = match scenario.as_str() {
        "disk_full" => (
            "磁盘空间占用排查（只读）",
            "sh -c 'df -h; echo \"--- TOP DIRS ---\"; du -xh --max-depth=1 / /var /var/log 2>/dev/null | sort -rh | head -n 15; echo \"--- DOCKER ---\"; docker system df 2>/dev/null || echo \"no docker\"'",
        ),
        "high_load" => (
            "内存与 CPU 负载排查（只读）",
            "sh -c 'uptime; echo \"--- MEM ---\"; free -m; echo \"--- TOP MEM ---\"; ps aux --sort=-%mem 2>/dev/null | head -n 11 || ps aux | head -n 11; echo \"--- TOP CPU ---\"; ps aux --sort=-%cpu 2>/dev/null | head -n 8 || true'",
        ),
        "service_down" => (
            "关键服务与报错排查（只读）",
            "sh -c 'echo \"--- FAILED ---\"; (systemctl --failed --no-pager 2>/dev/null || rc-status --crashed 2>/dev/null || true); echo \"--- SERVICES ---\"; for s in nginx openresty apache2 httpd caddy docker postgresql mysql mariadb redis-server redis 1panel; do systemctl is-active \"$s\" >/dev/null 2>&1 && echo \"$s: active\" || true; done; echo \"--- RECENT ERRORS ---\"; journalctl -p err -n 15 --no-pager 2>/dev/null || tail -n 15 /var/log/messages 2>/dev/null || true'",
        ),
        "reboot_check" => (
            "系统待重启原因与影响评估（只读）",
            "sh -c 'echo \"KERNEL=$(uname -r)\"; test -f /var/run/reboot-required && cat /var/run/reboot-required || echo \"no /var/run/reboot-required\"; test -f /var/run/reboot-required.pkgs && head -n 20 /var/run/reboot-required.pkgs || true; (needs-restarting -r 2>/dev/null || true); echo \"--- RUNNING SERVICES ---\"; systemctl list-units --type=service --state=running --no-pager 2>/dev/null | head -n 25 || true'",
        ),
        _ => return Err(format!("未知排障场景: {scenario}")),
    };

    let (target, sanitized, base_url, model, api_key, forbidden_owned, app_language) = {
        let db = state.lock_db();
        let rec = db.get_inspection(inspection_id).map_err(|e| e.to_string())?;
        let server = db.get_server(rec.server_id).map_err(|e| e.to_string())?;
        let crypto = state.lock_crypto();
        let target = build_ssh_target(&server, &crypto)?;
        let sanitized: SanitizedPayload =
            serde_json::from_str(&rec.sanitized_payload_json).map_err(|e| e.to_string())?;
        let (base_url, model, api_key) = load_llm_config(&db, &crypto)?;
        let forbidden_owned = collect_server_forbidden_values(&server, &crypto);
        let app_language = db
            .get_setting("app_language")
            .ok()
            .flatten()
            .unwrap_or_else(|| "zh-CN".to_string());
        (
            target,
            sanitized,
            base_url,
            model,
            api_key,
            forbidden_owned,
            app_language,
        )
    };

    let out = ssh_client::run_command(&target, command, 35)
        .await
        .map_err(|e| e.to_string())?;

    let combined = if out.stderr.trim().is_empty() {
        out.stdout
    } else if out.stdout.trim().is_empty() {
        out.stderr
    } else {
        format!("{}\n--- stderr ---\n{}", out.stdout, out.stderr)
    };
    let output_excerpt: String = combined.chars().take(4000).collect();

    let _ = state.lock_db().insert_execution_log(
        inspection_id,
        &format!("[一键排障:{title}] {command}"),
        false,
        false,
        Some(out.exit_code),
        Some(&output_excerpt),
    );

    let forbidden: Vec<&str> = forbidden_owned.iter().map(String::as_str).collect();
    let sanitized_output = sanitizer::sanitize_command_output(&output_excerpt, &forbidden);
    let payload_json = serde_json::to_string(&sanitized).map_err(|e| e.to_string())?;

    let (analysis, analysis_error) =
        if let Err(dlp_err) = sanitizer::assert_no_sensitive_leak(&payload_json, &forbidden)
            .and_then(|_| sanitizer::assert_no_sensitive_leak(&sanitized_output, &forbidden))
        {
            (None, Some(dlp_err))
        } else {
            match llm_client::request_command_followup(
                &base_url,
                &api_key,
                &model,
                &sanitized,
                title,
                Some(out.exit_code),
                &sanitized_output,
                &app_language,
            )
            .await
            {
                Ok(a) => (Some(a), None),
                Err(e) => (None, Some(e.to_string())),
            }
        };

    Ok(DiagnosticResult {
        scenario,
        title: title.to_string(),
        command: command.to_string(),
        exit_code: out.exit_code,
        output_excerpt,
        sanitized_output,
        analysis,
        analysis_error,
    })
}

struct BuiltExportBundle {
    bundle: ExportBundle,
    total_servers: usize,
    bundled_keys: usize,
    bundled_passwords: usize,
    missing_key_labels: Vec<String>,
    missing_password_labels: Vec<String>,
}

pub struct ExportBackupPayload {
    pub ciphertext: String,
    pub total_servers: usize,
    pub bundled_keys: usize,
    pub bundled_passwords: usize,
    pub missing_key_labels: Vec<String>,
    pub missing_password_labels: Vec<String>,
}

fn build_export_bundle(
    db: &Database,
    crypto: Option<&CryptoStore>,
) -> Result<BuiltExportBundle, String> {
    let servers_raw = db.list_servers().map_err(|e| e.to_string())?;
    let inspections_raw = db.list_all_inspections(500).map_err(|e| e.to_string())?;
    let execution_logs = db.list_execution_logs(500).map_err(|e| e.to_string())?;

    let server_map: std::collections::HashMap<i64, (&str, &str)> = servers_raw
        .iter()
        .map(|s| (s.id, (s.label.as_str(), s.anon_id.as_str())))
        .collect();

    let mut bundled_keys = 0usize;
    let mut bundled_passwords = 0usize;
    let mut missing_key_labels = Vec::new();
    let mut missing_password_labels = Vec::new();
    let total_servers = servers_raw.len();

    let servers = servers_raw
        .iter()
        .map(|s| {
            let (key_filename, key_pem, pub_pem, key_passphrase, ssh_password) =
                if s.auth_type == "private_key" {
                    let bundled = s
                        .private_key_path
                        .as_deref()
                        .and_then(ssh_key_mgr::read_private_key_for_backup);
                    let pass = if bundled.is_some() {
                        crypto
                            .and_then(|c| c.get_secret(&s.credential_ref).ok().flatten())
                            .filter(|pw| !pw.is_empty())
                    } else {
                        None
                    };
                    match bundled {
                        Some(b) => {
                            bundled_keys += 1;
                            (
                                Some(b.filename),
                                Some(b.private_key_pem),
                                b.public_key_pem,
                                pass,
                                None,
                            )
                        }
                        None => {
                            missing_key_labels.push(s.label.clone());
                            (None, None, None, None, None)
                        }
                    }
                } else {
                    let pw = crypto
                        .and_then(|c| c.get_secret(&s.credential_ref).ok().flatten())
                        .filter(|p| !p.is_empty());
                    if pw.is_some() {
                        bundled_passwords += 1;
                    } else {
                        missing_password_labels.push(s.label.clone());
                    }
                    (None, None, None, None, pw)
                };

            ExportServerItem {
                label: s.label.clone(),
                anon_id: s.anon_id.clone(),
                host: s.host.clone(),
                port: s.port,
                username: s.username.clone(),
                auth_type: s.auth_type.clone(),
                private_key_path: s.private_key_path.clone(),
                private_key_filename: key_filename,
                private_key_pem: key_pem,
                public_key_pem: pub_pem,
                private_key_passphrase: key_passphrase,
                ssh_password,
                host_key_fingerprint: s.host_key_fingerprint.clone(),
                last_status: s.last_status.clone(),
                last_checked_at: s.last_checked_at.clone(),
                created_at: s.created_at.clone(),
                expires_at: s.expires_at.clone(),
                monthly_price: s.monthly_price.clone(),
                provider_url: s.provider_url.clone(),
                region_tag: s.region_tag.clone(),
            }
        })
        .collect();

    let inspections = inspections_raw
        .into_iter()
        .map(|rec| {
            let (label, anon) = server_map
                .get(&rec.server_id)
                .map(|(l, a)| (Some((*l).to_string()), Some((*a).to_string())))
                .unwrap_or((None, None));
            ExportInspectionItem {
                id: rec.id,
                server_label: label,
                anon_id: anon,
                sanitized_payload: serde_json::from_str(&rec.sanitized_payload_json).ok(),
                llm_decision: rec
                    .llm_decision_json
                    .as_deref()
                    .and_then(|j| serde_json::from_str(j).ok()),
                created_at: rec.created_at,
            }
        })
        .collect();

    Ok(BuiltExportBundle {
        bundle: ExportBundle {
            exported_at: chrono::Utc::now().to_rfc3339(),
            app_version: env!("CARGO_PKG_VERSION").to_string(),
            security_note: "本加密备份文件使用 Argon2id + AES-256-GCM 整包加密保护，包含已托管主机的 SSH 私钥与 SSH 登录密码（不含大模型 API Key），请务必妥善保管备份密钥！".to_string(),
            servers,
            inspections,
            execution_logs,
        },
        total_servers,
        bundled_keys,
        bundled_passwords,
        missing_key_labels,
        missing_password_labels,
    })
}

pub fn export_encrypted_backup_with_stats(
    db: &Database,
    crypto: Option<&CryptoStore>,
    secret_key: &str,
) -> Result<ExportBackupPayload, String> {
    let built = build_export_bundle(db, crypto)?;
    let plaintext_json = zeroize::Zeroizing::new(
        serde_json::to_string_pretty(&built.bundle).map_err(|e| e.to_string())?,
    );
    let ciphertext = db_crypto::encrypt_backup_payload(&plaintext_json, secret_key)?;
    Ok(ExportBackupPayload {
        ciphertext,
        total_servers: built.total_servers,
        bundled_keys: built.bundled_keys,
        bundled_passwords: built.bundled_passwords,
        missing_key_labels: built.missing_key_labels,
        missing_password_labels: built.missing_password_labels,
    })
}

pub fn export_encrypted_backup_string(
    db: &Database,
    crypto: Option<&CryptoStore>,
    secret_key: &str,
) -> Result<String, String> {
    export_encrypted_backup_with_stats(db, crypto, secret_key).map(|p| p.ciphertext)
}

pub fn import_encrypted_backup_into_db(
    db: &Database,
    crypto: Option<&CryptoStore>,
    key_dir: Option<&std::path::Path>,
    encrypted_content: &str,
    secret_key: &str,
) -> Result<ImportResult, String> {
    db.require_unlocked().map_err(|e| e.to_string())?;
    let plaintext_json = zeroize::Zeroizing::new(
        db_crypto::decrypt_backup_payload(encrypted_content, secret_key)?,
    );
    let parsed: serde_json::Value =
        serde_json::from_str(&plaintext_json).map_err(|e| format!("解析解密后的备份 JSON 失败：{e}"))?;
    let list_val = if parsed.is_array() {
        parsed
    } else if let Some(arr) = parsed.get("servers") {
        arr.clone()
    } else {
        return Err("解密后的备份中未找到 servers 列表".to_string());
    };

    let items: Vec<ImportServerItem> =
        serde_json::from_value(list_val).map_err(|e| format!("备份服务器数据结构无效：{e}"))?;
    import_servers_into_db(db, crypto, key_dir, items)
}

#[tauri::command]
fn generate_backup_key() -> String {
    db_crypto::generate_random_backup_key()
}

#[tauri::command]
async fn export_encrypted_backup(
    state: State<'_, AppState>,
    secret_key: String,
) -> Result<Option<ExportBackupResult>, String> {
    let payload = {
        let db = state.lock_db();
        let crypto = state.lock_crypto();
        export_encrypted_backup_with_stats(&db, Some(&crypto), &secret_key)?
    };
    let ts = chrono::Local::now().format("%Y%m%d-%H%M");
    let default_filename = format!("vps-advisor-backup-{ts}.vpsbak");
    let saved = desktop_io::save_export_file_dialog(
        default_filename,
        payload.ciphertext,
        "加密备份文件 (.vpsbak)".to_string(),
        vec!["vpsbak".to_string()],
    )
    .await?;

    Ok(saved.map(|saved_path| ExportBackupResult {
        saved_path,
        total_servers: payload.total_servers,
        bundled_keys: payload.bundled_keys,
        bundled_passwords: payload.bundled_passwords,
        missing_key_labels: payload.missing_key_labels,
        missing_password_labels: payload.missing_password_labels,
    }))
}

#[tauri::command]
fn import_encrypted_backup(
    state: State<AppState>,
    encrypted_content: String,
    secret_key: String,
) -> Result<ImportResult, String> {
    let db = state.lock_db();
    let crypto = state.lock_crypto();
    let data_dir = crypto.status().data_dir;
    let key_dir = ssh_key_mgr::default_key_storage_dir(std::path::Path::new(&data_dir));
    import_encrypted_backup_into_db(&db, Some(&crypto), Some(&key_dir), &encrypted_content, &secret_key)
}

#[tauri::command]
async fn pick_private_key_file() -> Result<Option<String>, String> {
    desktop_io::pick_private_key_dialog().await
}

#[tauri::command]
async fn pick_import_file() -> Result<Option<desktop_io::PickedImportFile>, String> {
    desktop_io::pick_import_file_dialog().await
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    desktop_io::open_url_in_browser(&url)
}

#[tauri::command]
fn open_data_dir(state: State<AppState>) -> Result<(), String> {
    state
        .lock_db()
        .require_unlocked()
        .map_err(|e| e.to_string())?;
    let dir = state.lock_crypto().status().data_dir;
    desktop_io::open_local_directory(std::path::Path::new(&dir))
}

#[tauri::command]
fn open_ssh_keys_dir(state: State<AppState>) -> Result<(), String> {
    state
        .lock_db()
        .require_unlocked()
        .map_err(|e| e.to_string())?;
    let data_dir = state.lock_crypto().status().data_dir;
    let key_dir = ssh_key_mgr::default_key_storage_dir(std::path::Path::new(&data_dir));
    std::fs::create_dir_all(&key_dir).map_err(|e| format!("创建密钥目录失败：{e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&key_dir, std::fs::Permissions::from_mode(0o700));
        if let Some(ssh_parent) = key_dir.parent() {
            if ssh_parent.file_name().and_then(|n| n.to_str()) == Some(".ssh") {
                let _ =
                    std::fs::set_permissions(ssh_parent, std::fs::Permissions::from_mode(0o700));
            }
        }
    }
    desktop_io::open_local_directory(&key_dir)
}

#[tauri::command]
fn get_app_language(state: State<AppState>) -> Option<String> {
    state
        .lock_db()
        .get_setting("app_language")
        .ok()
        .flatten()
        .map(|s| llm_client::normalize_language(&s).to_string())
}

#[tauri::command]
fn set_app_language(state: State<AppState>, language: String) -> Result<String, String> {
    let normalized = llm_client::normalize_language(&language).to_string();
    state
        .lock_db()
        .set_setting("app_language", &normalized)
        .map_err(|e| e.to_string())?;
    Ok(normalized)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_state = AppState::initialize().expect("初始化本地数据库与加密存储失败");
    tauri::Builder::default()
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            get_storage_status,
            get_app_language,
            set_app_language,
            unlock_vault,
            lock_vault,
            change_master_password,
            list_servers,
            add_server,
            update_server,
            setup_ssh_key_login,
            verify_ssh_key_login,
            disable_ssh_password_auth,
            import_servers,
            import_encrypted_backup,
            generate_backup_key,
            export_encrypted_backup,
            confirm_fingerprint,
            delete_server,
            inspect_server,
            get_latest_inspection,
            analyze_inspection,
            analyze_command_output,
            run_diagnostic_scenario,
            evaluate_command_risk,
            execute_suggested_command,
            list_execution_logs,
            pick_private_key_file,
            pick_import_file,
            open_external_url,
            open_data_dir,
            open_ssh_keys_dir,
            get_llm_settings,
            save_llm_settings,
            test_llm_settings,
        ])
        .run(tauri::generate_context!())
        .expect("启动 VPS 智能运维决策面板失败");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_ipv4_and_ipv6() {
        assert!(validate_ip_address("192.168.1.10").is_ok());
        assert!(validate_ip_address("2001:db8::1").is_ok());
        assert!(validate_ip_address("not-an-ip.example.com").is_err());
    }

    #[test]
    fn normalizes_excel_and_iso_expiry_dates() {
        assert_eq!(normalize_expiry_date("2027/1/5"), "2027-01-05");
        assert_eq!(normalize_expiry_date("2027/12/31 0:00"), "2027-12-31");
        assert_eq!(normalize_expiry_date("2027.3.9"), "2027-03-09");
        assert_eq!(normalize_expiry_date("2027-06-15"), "2027-06-15");
    }

    #[test]
    fn import_separates_duplicates_from_invalid_and_restores_fingerprint() {
        let db = Database::open_in_memory().unwrap();
        let items = vec![
            ImportServerItem {
                label: "日本1号".into(),
                host: "203.0.113.10".into(),
                port: Some(22),
                username: Some("root".into()),
                auth_type: Some("password".into()),
                private_key_path: None,
                private_key_filename: None,
                private_key_pem: None,
                public_key_pem: None,
                private_key_passphrase: None,
                ssh_password: None,
                host_key_fingerprint: Some("SHA256:abcdef1234567890".into()),
                expires_at: Some("2027/1/5".into()),
                monthly_price: Some("$5/月".into()),
                provider_url: Some("https://console.example.com".into()),
                region_tag: Some("日本东京".into()),
            },
            // Duplicate of the first server
            ImportServerItem {
                label: "日本1号-重复".into(),
                host: "203.0.113.10".into(),
                port: Some(22),
                username: Some("root".into()),
                auth_type: Some("password".into()),
                private_key_path: None,
                private_key_filename: None,
                private_key_pem: None,
                public_key_pem: None,
                private_key_passphrase: None,
                ssh_password: None,
                host_key_fingerprint: None,
                expires_at: None,
                monthly_price: None,
                provider_url: None,
                region_tag: None,
            },
            // Out-of-range port should be rejected per-row without failing the whole batch
            ImportServerItem {
                label: "端口超限".into(),
                host: "203.0.113.20".into(),
                port: Some(70000),
                username: Some("root".into()),
                auth_type: Some("password".into()),
                private_key_path: None,
                private_key_filename: None,
                private_key_pem: None,
                public_key_pem: None,
                private_key_passphrase: None,
                ssh_password: None,
                host_key_fingerprint: None,
                expires_at: None,
                monthly_price: None,
                provider_url: None,
                region_tag: None,
            },
            // Invalid IP
            ImportServerItem {
                label: "无效IP".into(),
                host: "not-an-ip".into(),
                port: Some(22),
                username: None,
                auth_type: None,
                private_key_path: None,
                private_key_filename: None,
                private_key_pem: None,
                public_key_pem: None,
                private_key_passphrase: None,
                ssh_password: None,
                host_key_fingerprint: None,
                expires_at: None,
                monthly_price: None,
                provider_url: None,
                region_tag: None,
            },
        ];

        let res = import_servers_into_db(&db, None, None, items).unwrap();
        assert_eq!(res.imported, 1);
        assert_eq!(res.duplicates, 1);
        assert_eq!(res.invalid, 2);
        assert_eq!(res.skipped, 3);
        assert_eq!(res.needs_credentials, 1);
        assert_eq!(res.restored_keys, 0);
        assert_eq!(res.errors.len(), 2);

        let servers = db.list_servers().unwrap();
        assert_eq!(servers.len(), 1);
        assert_eq!(
            servers[0].host_key_fingerprint.as_deref(),
            Some("SHA256:abcdef1234567890")
        );
        assert_eq!(servers[0].expires_at.as_deref(), Some("2027-01-05"));
        assert_eq!(servers[0].last_status, "needs_credentials");
    }

    #[test]
    fn encrypted_backup_exports_ciphertext_and_restores_private_key_across_machines() {
        let dir_pc_a = tempfile::tempdir().unwrap();
        let dir_pc_b = tempfile::tempdir().unwrap();
        let keys_a = dir_pc_a.path().join("keys");
        let keys_b = dir_pc_b.path().join("keys");

        let crypto_a =
            CryptoStore::new_file_only(dir_pc_a.path().join("vault.enc"), "MasterA!2026");
        let crypto_b =
            CryptoStore::new_file_only(dir_pc_b.path().join("vault.enc"), "MasterB!2026");

        let db_source = Database::open_in_memory().unwrap();
        let generated_key =
            ssh_key_mgr::generate_ed25519_keypair(&keys_a, "VPS_01", Some("BackupKeyPass!9"))
                .unwrap();
        crypto_a
            .set_secret("server_cred_vps_01", "BackupKeyPass!9")
            .unwrap();

        // Server 1: real private key on PC A (must be bundled inside encrypted .vpsbak and auto-restored on PC B)
        let srv1 = db_source
            .insert_server(
                "生产日本机",
                "VPS_01",
                "203.0.113.99",
                22022,
                "ops_user",
                "private_key",
                Some(&generated_key.private_key_path.to_string_lossy()),
                "server_cred_vps_01",
                Some("2027-08-01"),
                Some("$8/月"),
                Some("https://cloud.example.com"),
                Some("日本东京"),
            )
            .unwrap();
        db_source
            .update_server_fingerprint(srv1.id, "SHA256:verifiedfp9999")
            .unwrap();

        // Server 2: private_key pointing to a non-existent file (simulates missing key -> must be flagged needs_credentials on PC B)
        let _srv2 = db_source
            .insert_server(
                "缺失私钥机",
                "VPS_02",
                "203.0.113.100",
                22,
                "root",
                "private_key",
                Some(r"C:\Users\ghost\.ssh\missing_key"),
                "server_cred_vps_02",
                None,
                None,
                None,
                None,
            )
            .unwrap();

        // Server 3: password-authenticated server (must be bundled inside encrypted .vpsbak and restored on PC B)
        crypto_a
            .set_secret("server_cred_vps_03", "SuperSecretVpsPw!2026")
            .unwrap();
        let srv3 = db_source
            .insert_server(
                "新加坡密码机",
                "VPS_03",
                "203.0.113.101",
                2222,
                "root",
                "password",
                None,
                "server_cred_vps_03",
                None,
                Some("$4/月"),
                None,
                Some("新加坡"),
            )
            .unwrap();
        db_source
            .update_server_fingerprint(srv3.id, "SHA256:verifiedfp3333")
            .unwrap();

        let backup_key = db_crypto::generate_random_backup_key();
        let exported =
            export_encrypted_backup_with_stats(&db_source, Some(&crypto_a), &backup_key).unwrap();
        let encrypted_bak = exported.ciphertext;
        assert_eq!(exported.total_servers, 3);
        assert_eq!(exported.bundled_keys, 1);
        assert_eq!(exported.bundled_passwords, 1);
        assert_eq!(exported.missing_key_labels, vec!["缺失私钥机".to_string()]);

        // Exported .vpsbak must NEVER expose plaintext host, port, username, label, private key PEM, passphrase, or SSH password
        assert!(!encrypted_bak.contains("203.0.113.99"));
        assert!(!encrypted_bak.contains("22022"));
        assert!(!encrypted_bak.contains("ops_user"));
        assert!(!encrypted_bak.contains("生产日本机"));
        assert!(!encrypted_bak.contains("SHA256:verifiedfp9999"));
        assert!(!encrypted_bak.contains("BEGIN OPENSSH PRIVATE KEY"));
        assert!(!encrypted_bak.contains("BackupKeyPass!9"));
        assert!(!encrypted_bak.contains("SuperSecretVpsPw!2026"));

        // Import onto brand-new PC B with different DEK, different CryptoStore, and empty keys_b directory
        let db_target = Database::open_in_memory().unwrap();
        assert!(import_encrypted_backup_into_db(
            &db_target,
            Some(&crypto_b),
            Some(&keys_b),
            &encrypted_bak,
            "WrongKey123",
        )
        .is_err());

        let res = import_encrypted_backup_into_db(
            &db_target,
            Some(&crypto_b),
            Some(&keys_b),
            &encrypted_bak,
            &backup_key,
        )
        .unwrap();
        assert_eq!(res.imported, 3);
        assert_eq!(res.recovered_existing, 0);
        assert_eq!(res.duplicates, 0);
        assert_eq!(res.invalid, 0);
        assert_eq!(res.restored_keys, 1);
        assert_eq!(res.restored_passwords, 1);
        assert_eq!(res.needs_credentials, 1);

        let restored = db_target.list_servers().unwrap();
        assert_eq!(restored.len(), 3);

        let r1 = restored.iter().find(|s| s.host == "203.0.113.99").unwrap();
        assert_eq!(r1.label, "生产日本机");
        assert_eq!(r1.port, 22022);
        assert_eq!(r1.username, "ops_user");
        assert_eq!(r1.host_key_fingerprint.as_deref(), Some("SHA256:verifiedfp9999"));
        assert_ne!(r1.last_status, "needs_credentials");

        // Verify PC B restored the private key inside keys_b + passphrase in crypto_b and it loads cleanly!
        let restored_key_path = PathBuf::from(r1.private_key_path.as_deref().unwrap());
        assert!(restored_key_path.starts_with(&keys_b));
        assert!(restored_key_path.is_file());
        let restored_pass = crypto_b.get_secret(&r1.credential_ref).unwrap();
        assert_eq!(restored_pass.as_deref(), Some("BackupKeyPass!9"));
        let loaded = russh_keys::load_secret_key(&restored_key_path, restored_pass.as_deref()).unwrap();
        assert_eq!(
            format!("SHA256:{}", loaded.clone_public_key().unwrap().fingerprint()),
            generated_key.fingerprint
        );

        let r2 = restored.iter().find(|s| s.host == "203.0.113.100").unwrap();
        assert_eq!(r2.last_status, "needs_credentials");

        // Verify PC B restored the SSH password for Server 3 and did NOT mark it needs_credentials!
        let r3 = restored.iter().find(|s| s.host == "203.0.113.101").unwrap();
        assert_eq!(r3.auth_type, "password");
        assert_ne!(r3.last_status, "needs_credentials");
        assert_eq!(r3.host_key_fingerprint.as_deref(), Some("SHA256:verifiedfp3333"));
        let restored_ssh_pw = crypto_b.get_secret(&r3.credential_ref).unwrap();
        assert_eq!(restored_ssh_pw.as_deref(), Some("SuperSecretVpsPw!2026"));

        // Disaster recovery scenario: user accidentally deletes the local private key file on PC B
        // and loses the password in OS credential store while status is still "online" (P1-1),
        // then re-imports the same .vpsbak.
        std::fs::remove_file(&restored_key_path).unwrap();
        assert!(!restored_key_path.exists());
        crypto_b.delete_secret(&r3.credential_ref).unwrap();
        db_target.update_server_status(r3.id, "online").unwrap();

        // Also verify P2-2: exporting while r3 is missing its password reports it in missing_password_labels
        let partial_export =
            export_encrypted_backup_with_stats(&db_target, Some(&crypto_b), &backup_key).unwrap();
        assert_eq!(
            partial_export.missing_password_labels,
            vec!["新加坡密码机".to_string()]
        );

        let res_recover = import_encrypted_backup_into_db(
            &db_target,
            Some(&crypto_b),
            Some(&keys_b),
            &encrypted_bak,
            &backup_key,
        )
        .unwrap();
        assert_eq!(res_recover.imported, 0);
        assert_eq!(res_recover.recovered_existing, 2);
        assert_eq!(res_recover.restored_keys, 1);
        assert_eq!(res_recover.restored_passwords, 1);
        assert_eq!(res_recover.duplicates, 1);

        let after_recover = db_target.list_servers().unwrap();
        let r1_after = after_recover
            .iter()
            .find(|s| s.host == "203.0.113.99")
            .unwrap();
        let recovered_key_path = PathBuf::from(r1_after.private_key_path.as_deref().unwrap());
        assert!(recovered_key_path.starts_with(&keys_b));
        assert!(recovered_key_path.is_file());
        let recovered_pass = crypto_b.get_secret(&r1_after.credential_ref).unwrap();
        assert_eq!(recovered_pass.as_deref(), Some("BackupKeyPass!9"));
        let loaded_again =
            russh_keys::load_secret_key(&recovered_key_path, recovered_pass.as_deref()).unwrap();
        assert_eq!(
            format!("SHA256:{}", loaded_again.clone_public_key().unwrap().fingerprint()),
            generated_key.fingerprint
        );
        let r3_after = after_recover
            .iter()
            .find(|s| s.host == "203.0.113.101")
            .unwrap();
        assert_ne!(r3_after.last_status, "needs_credentials");
        assert_eq!(
            crypto_b.get_secret(&r3_after.credential_ref).unwrap().as_deref(),
            Some("SuperSecretVpsPw!2026")
        );

        // Plaintext JSON/CSV import (crypto=None, key_dir=None) MUST refuse to write embedded private_key_pem or ssh_password
        let db_plain = Database::open_in_memory().unwrap();
        let key_pem_text = std::fs::read_to_string(&generated_key.private_key_path).unwrap();
        let plain_items = vec![ImportServerItem {
            label: "明文导入主机".into(),
            host: "203.0.113.150".into(),
            port: Some(22),
            username: Some("root".into()),
            auth_type: Some("private_key".into()),
            private_key_path: None,
            private_key_filename: Some("smuggled_key".into()),
            private_key_pem: Some(key_pem_text),
            public_key_pem: None,
            private_key_passphrase: Some("BackupKeyPass!9".into()),
            ssh_password: None,
            host_key_fingerprint: None,
            expires_at: None,
            monthly_price: None,
            provider_url: None,
            region_tag: None,
        }];
        let plain_res = import_servers_into_db(&db_plain, None, None, plain_items).unwrap();
        assert_eq!(plain_res.imported, 1);
        assert_eq!(plain_res.restored_keys, 0);
        assert_eq!(plain_res.needs_credentials, 1);
        let plain_srv = db_plain.list_servers().unwrap();
        assert_eq!(plain_srv[0].last_status, "needs_credentials");
        assert!(plain_srv[0].private_key_path.is_none());
    }

    #[test]
    fn credential_refs_are_globally_unique_and_manual_commands_are_sanitized() {
        let ref1 = db_crypto::generate_credential_ref("VPS_01");
        let ref2 = db_crypto::generate_credential_ref("VPS_01");
        assert_ne!(ref1, ref2);
        assert!(ref1.starts_with("server_cred_vps_01_"));

        // Manual command containing IP, Bearer token, custom user, and password must be redacted before LLM follow-up
        let raw_cmd = r#"curl -H "Authorization: Bearer sk-live-secret-1234567890" http://203.0.113.88:8080/health && mysql -u ops_zhangsan -pSuperSecret99"#;
        let forbidden = ["203.0.113.88", "ops_zhangsan", "SuperSecret99"];
        let sanitized_cmd = sanitizer::sanitize_command_output(raw_cmd, &forbidden);
        assert!(!sanitized_cmd.contains("203.0.113.88"));
        assert!(!sanitized_cmd.contains("ops_zhangsan"));
        assert!(!sanitized_cmd.contains("SuperSecret99"));
        assert!(!sanitized_cmd.contains("sk-live-secret-1234567890"));
        assert!(sanitizer::assert_no_sensitive_leak(&sanitized_cmd, &forbidden).is_ok());
    }
}
