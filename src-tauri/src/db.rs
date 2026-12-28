use crate::db_crypto::{self, DekEnvelope, SshLoginProfile};
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use std::path::Path;
use thiserror::Error;
use zeroize::Zeroizing;

const DB_DEK_ENVELOPE_KEY: &str = "db_dek_envelope";
const ENCRYPTED_PLACEHOLDER: &str = "[ENCRYPTED]";

#[derive(Debug, Error)]
pub enum DbError {
    #[error("数据库错误: {0}")]
    Sqlite(#[from] rusqlite::Error),
    #[error("未找到记录: {0}")]
    NotFound(String),
    #[error("本地数据库已锁定，请先输入主密码解锁")]
    Locked,
    #[error("数据库加密错误: {0}")]
    Crypto(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerRecord {
    pub id: i64,
    pub label: String,
    pub anon_id: String,
    pub host: String,
    pub port: u16,
    pub username: String,
    pub auth_type: String,
    pub private_key_path: Option<String>,
    pub credential_ref: String,
    pub host_key_fingerprint: Option<String>,
    pub last_status: String,
    pub last_checked_at: Option<String>,
    pub created_at: String,
    // v0.3.0 local-only asset fields (NEVER sent to LLM)
    #[serde(default)]
    pub expires_at: Option<String>,
    #[serde(default)]
    pub monthly_price: Option<String>,
    #[serde(default)]
    pub provider_url: Option<String>,
    #[serde(default)]
    pub region_tag: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InspectionRecord {
    pub id: i64,
    pub server_id: i64,
    pub raw_metrics_json: String,
    pub sanitized_payload_json: String,
    pub llm_decision_json: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExecutionLogRecord {
    pub id: i64,
    pub inspection_id: i64,
    pub server_label: Option<String>,
    pub anon_id: Option<String>,
    pub command_text: String,
    pub blocked_by_guard: bool,
    #[serde(default)]
    pub force_unlocked: bool,
    pub exit_code: Option<i32>,
    pub output_excerpt: Option<String>,
    pub executed_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LlmSettings {
    pub base_url: String,
    pub model: String,
    pub has_api_key: bool,
}

pub struct Database {
    conn: Connection,
    dek: Option<Zeroizing<[u8; 32]>>,
}

struct RawServerDbRow {
    id: i64,
    label: String,
    anon_id: String,
    host: String,
    port: u16,
    username: String,
    auth_type: String,
    private_key_path: Option<String>,
    credential_ref: String,
    host_key_fingerprint: Option<String>,
    last_status: String,
    last_checked_at: Option<String>,
    created_at: String,
    expires_at: Option<String>,
    monthly_price: Option<String>,
    provider_url: Option<String>,
    region_tag: Option<String>,
    ssh_profile_enc: Option<String>,
}

impl Database {
    pub fn open<P: AsRef<Path>>(path: P) -> Result<Self, DbError> {
        if let Some(parent) = path.as_ref().parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let conn = Connection::open(path)?;
        conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;")?;
        let db = Self { conn, dek: None };
        db.init_schema()?;
        Ok(db)
    }

    /// Open an in-memory SQLite database pre-unlocked with a test master password (for unit tests).
    pub fn open_in_memory() -> Result<Self, DbError> {
        let conn = Connection::open_in_memory()?;
        conn.execute_batch("PRAGMA foreign_keys = ON; PRAGMA secure_delete = ON;")?;
        let mut db = Self { conn, dek: None };
        db.init_schema()?;
        db.unlock_with_master_password("unit-test-master-key")?;
        Ok(db)
    }

    fn init_schema(&self) -> Result<(), DbError> {
        self.conn.execute_batch(
            r#"
            CREATE TABLE IF NOT EXISTS servers (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              label TEXT NOT NULL,
              anon_id TEXT NOT NULL UNIQUE,
              host TEXT NOT NULL,
              port INTEGER NOT NULL DEFAULT 0,
              username TEXT NOT NULL DEFAULT '[ENCRYPTED]',
              auth_type TEXT NOT NULL DEFAULT 'encrypted',
              private_key_path TEXT,
              credential_ref TEXT NOT NULL,
              host_key_fingerprint TEXT,
              last_status TEXT NOT NULL DEFAULT 'unknown',
              last_checked_at TEXT,
              created_at TEXT NOT NULL,
              expires_at TEXT,
              monthly_price TEXT,
              provider_url TEXT,
              region_tag TEXT,
              ssh_profile_enc TEXT
            );

            CREATE TABLE IF NOT EXISTS inspections (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
              raw_metrics_json TEXT NOT NULL,
              sanitized_payload_json TEXT NOT NULL,
              llm_decision_json TEXT,
              created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS execution_logs (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              inspection_id INTEGER NOT NULL REFERENCES inspections(id) ON DELETE CASCADE,
              command_text TEXT NOT NULL,
              blocked_by_guard INTEGER NOT NULL DEFAULT 0,
              force_unlocked INTEGER NOT NULL DEFAULT 0,
              exit_code INTEGER,
              output_excerpt TEXT,
              executed_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS app_settings (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL
            );
            "#,
        )?;
        self.migrate_servers_columns()?;
        self.migrate_execution_logs_columns()?;
        let _ = self.prune_old_records(50, 300);
        Ok(())
    }

    /// Seamlessly add v0.3.0 asset columns and v0.5.0 encrypted SSH column without data loss.
    fn migrate_servers_columns(&self) -> Result<(), DbError> {
        let mut stmt = self.conn.prepare("PRAGMA table_info(servers)")?;
        let cols: HashSet<String> = stmt
            .query_map([], |row| row.get::<_, String>(1))?
            .filter_map(Result::ok)
            .collect();

        for (col, def) in [
            ("expires_at", "TEXT"),
            ("monthly_price", "TEXT"),
            ("provider_url", "TEXT"),
            ("region_tag", "TEXT"),
            ("ssh_profile_enc", "TEXT"),
        ] {
            if !cols.contains(col) {
                self.conn.execute(
                    &format!("ALTER TABLE servers ADD COLUMN {col} {def}"),
                    [],
                )?;
            }
        }
        Ok(())
    }

    /// Seamlessly add v0.4.0 force_unlocked audit column to existing databases without data loss.
    fn migrate_execution_logs_columns(&self) -> Result<(), DbError> {
        let mut stmt = self.conn.prepare("PRAGMA table_info(execution_logs)")?;
        let cols: HashSet<String> = stmt
            .query_map([], |row| row.get::<_, String>(1))?
            .filter_map(Result::ok)
            .collect();

        if !cols.contains("force_unlocked") {
            self.conn.execute(
                "ALTER TABLE execution_logs ADD COLUMN force_unlocked INTEGER NOT NULL DEFAULT 0",
                [],
            )?;
        }
        Ok(())
    }

    pub fn is_encryption_initialized(&self) -> bool {
        self.get_setting(DB_DEK_ENVELOPE_KEY)
            .ok()
            .flatten()
            .map(|v| !v.trim().is_empty())
            .unwrap_or(false)
    }

    pub fn is_unlocked(&self) -> bool {
        self.dek.is_some()
    }

    pub fn has_legacy_plaintext_servers(&self) -> bool {
        self.conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM servers WHERE ssh_profile_enc IS NULL OR ssh_profile_enc = '')",
                [],
                |row| row.get::<_, i64>(0),
            )
            .map(|v| v != 0)
            .unwrap_or(false)
    }

    /// Unlock the database with the user's master password.
    /// On first run (or upgrade from pre-encryption versions), creates a fresh random 256-bit DEK,
    /// wraps it with Argon2id(master_password), encrypts all legacy plaintext SSH records in-place,
    /// and runs `VACUUM` with `secure_delete=ON` to wipe old plaintext pages from disk.
    pub fn unlock_with_master_password(&mut self, master_password: &str) -> Result<usize, DbError> {
        self.unlock_with_master_password_opts(master_password, false)
    }

    /// Variant of `unlock_with_master_password` allowing a pre-existing legacy fallback vault's
    /// already-verified password (even if < 6 chars) to initialize the DB DEK during seamless upgrade.
    pub fn unlock_with_master_password_opts(
        &mut self,
        master_password: &str,
        allow_legacy_weak_init: bool,
    ) -> Result<usize, DbError> {
        let dek = if let Some(raw_env) = self.get_setting(DB_DEK_ENVELOPE_KEY)? {
            let env: DekEnvelope = serde_json::from_str(&raw_env)
                .map_err(|_| DbError::Crypto("数据库密钥信封格式损坏".to_string()))?;
            db_crypto::unwrap_dek_envelope(&env, master_password).map_err(DbError::Crypto)?
        } else {
            let (env, dek) = db_crypto::create_dek_envelope_with_options(
                master_password,
                !allow_legacy_weak_init,
            )
            .map_err(DbError::Crypto)?;
            let encoded = serde_json::to_string(&env)
                .map_err(|e| DbError::Crypto(format!("序列化密钥信封失败：{e}")))?;
            self.set_setting(DB_DEK_ENVELOPE_KEY, &encoded)?;
            dek
        };

        self.dek = Some(dek);
        let migrated = self.migrate_plaintext_servers_to_encrypted()?;
        Ok(migrated)
    }

    /// Re-wrap the existing random 256-bit DEK with a new master password without touching encrypted rows.
    pub fn change_master_password(
        &mut self,
        current_password: &str,
        new_password: &str,
    ) -> Result<(), DbError> {
        self.require_unlocked()?;
        let raw_env = self
            .get_setting(DB_DEK_ENVELOPE_KEY)?
            .ok_or(DbError::Locked)?;
        let env: DekEnvelope = serde_json::from_str(&raw_env)
            .map_err(|_| DbError::Crypto("数据库密钥信封格式损坏".to_string()))?;
        let dek = db_crypto::unwrap_dek_envelope(&env, current_password).map_err(DbError::Crypto)?;
        let next_env =
            db_crypto::wrap_dek_with_password(&dek, new_password).map_err(DbError::Crypto)?;
        let encoded = serde_json::to_string(&next_env)
            .map_err(|e| DbError::Crypto(format!("序列化密钥信封失败：{e}")))?;
        self.set_setting(DB_DEK_ENVELOPE_KEY, &encoded)?;
        self.dek = Some(dek);
        Ok(())
    }

    /// Wipe the 256-bit random DEK from memory immediately.
    pub fn lock(&mut self) {
        self.dek = None;
    }

    pub fn require_unlocked(&self) -> Result<(), DbError> {
        self.require_dek().map(|_| ())
    }

    fn require_dek(&self) -> Result<&[u8; 32], DbError> {
        self.dek.as_deref().ok_or(DbError::Locked)
    }

    fn migrate_plaintext_servers_to_encrypted(&mut self) -> Result<usize, DbError> {
        let dek = Zeroizing::new(*self.require_dek()?);
        let pending: Vec<(i64, String, SshLoginProfile)> = {
            let mut stmt = self.conn.prepare(
                r#"
                SELECT id, anon_id, host, port, username, auth_type, private_key_path, host_key_fingerprint
                FROM servers
                WHERE ssh_profile_enc IS NULL OR ssh_profile_enc = ''
                "#,
            )?;
            let rows = stmt.query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)?,
                    row.get::<_, String>(1)?,
                    SshLoginProfile {
                        host: row.get::<_, String>(2)?,
                        port: row.get::<_, i64>(3)?.clamp(1, 65535) as u16,
                        username: row.get::<_, String>(4)?,
                        auth_type: row.get::<_, String>(5)?,
                        private_key_path: row.get::<_, Option<String>>(6)?,
                        host_key_fingerprint: row.get::<_, Option<String>>(7)?,
                    },
                ))
            })?;
            let mut out = Vec::new();
            for r in rows {
                out.push(r?);
            }
            out
        };

        if pending.is_empty() {
            return Ok(0);
        }

        let count = pending.len();
        let tx = self.conn.transaction()?;
        for (id, anon_id, profile) in pending {
            let enc = db_crypto::encrypt_ssh_profile(&dek, &anon_id, &profile)
                .map_err(DbError::Crypto)?;
            tx.execute(
                r#"
                UPDATE servers SET
                  host = ?1,
                  port = 0,
                  username = ?1,
                  auth_type = 'encrypted',
                  private_key_path = NULL,
                  host_key_fingerprint = NULL,
                  ssh_profile_enc = ?2
                WHERE id = ?3
                "#,
                params![ENCRYPTED_PLACEHOLDER, enc, id],
            )?;
        }
        tx.commit()?;

        // Scrub historical plaintext pages from the SQLite file on disk
        let _ = self
            .conn
            .execute_batch("PRAGMA secure_delete = ON; VACUUM;");
        Ok(count)
    }

    /// Keep SQLite database lean over long-term usage by retaining the most recent N inspections
    /// per server and most recent M execution logs. Safe to call while DB is locked.
    pub fn prune_old_records(
        &self,
        keep_inspections_per_server: i64,
        keep_execution_logs: i64,
    ) -> Result<(), DbError> {
        self.conn.execute(
            r#"
            DELETE FROM execution_logs
            WHERE id NOT IN (
              SELECT id FROM execution_logs ORDER BY id DESC LIMIT ?1
            )
            "#,
            params![keep_execution_logs],
        )?;
        let mut stmt = self.conn.prepare("SELECT id FROM servers")?;
        let server_ids: Vec<i64> = stmt
            .query_map([], |row| row.get::<_, i64>(0))?
            .filter_map(Result::ok)
            .collect();
        for server_id in server_ids {
            self.conn.execute(
                r#"
                DELETE FROM inspections
                WHERE server_id = ?1
                  AND id NOT IN (
                    SELECT id FROM inspections WHERE server_id = ?1 ORDER BY id DESC LIMIT ?2
                  )
                "#,
                params![server_id, keep_inspections_per_server],
            )?;
        }
        Ok(())
    }

    pub fn next_anon_id(&self) -> Result<String, DbError> {
        let max_id: i64 = self
            .conn
            .query_row("SELECT COALESCE(MAX(id), 0) FROM servers", [], |row| {
                row.get(0)
            })?;
        let mut candidate = max_id + 1;
        loop {
            let anon = format!("VPS_{:02}", candidate);
            let exists: Option<i64> = self
                .conn
                .query_row(
                    "SELECT id FROM servers WHERE anon_id = ?1",
                    params![&anon],
                    |row| row.get(0),
                )
                .optional()?;
            if exists.is_none() {
                return Ok(anon);
            }
            candidate += 1;
        }
    }

    fn map_raw_server_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<RawServerDbRow> {
        Ok(RawServerDbRow {
            id: row.get(0)?,
            label: row.get(1)?,
            anon_id: row.get(2)?,
            host: row.get(3)?,
            port: row.get::<_, i64>(4)?.clamp(0, 65535) as u16,
            username: row.get(5)?,
            auth_type: row.get(6)?,
            private_key_path: row.get(7)?,
            credential_ref: row.get(8)?,
            host_key_fingerprint: row.get(9)?,
            last_status: row.get(10)?,
            last_checked_at: row.get(11)?,
            created_at: row.get(12)?,
            expires_at: row.get(13)?,
            monthly_price: row.get(14)?,
            provider_url: row.get(15)?,
            region_tag: row.get(16)?,
            ssh_profile_enc: row.get(17)?,
        })
    }

    fn decrypt_server_row(&self, raw: RawServerDbRow) -> Result<ServerRecord, DbError> {
        let dek = self.require_dek()?;
        let profile = if let Some(enc) = raw.ssh_profile_enc.as_deref().filter(|s| !s.is_empty()) {
            db_crypto::decrypt_ssh_profile(dek, &raw.anon_id, enc).map_err(DbError::Crypto)?
        } else {
            SshLoginProfile {
                host: raw.host,
                port: raw.port,
                username: raw.username,
                auth_type: raw.auth_type,
                private_key_path: raw.private_key_path,
                host_key_fingerprint: raw.host_key_fingerprint,
            }
        };

        Ok(ServerRecord {
            id: raw.id,
            label: raw.label,
            anon_id: raw.anon_id,
            host: profile.host,
            port: profile.port,
            username: profile.username,
            auth_type: profile.auth_type,
            private_key_path: profile.private_key_path,
            credential_ref: raw.credential_ref,
            host_key_fingerprint: profile.host_key_fingerprint,
            last_status: raw.last_status,
            last_checked_at: raw.last_checked_at,
            created_at: raw.created_at,
            expires_at: raw.expires_at,
            monthly_price: raw.monthly_price,
            provider_url: raw.provider_url,
            region_tag: raw.region_tag,
        })
    }

    #[allow(clippy::too_many_arguments)]
    pub fn insert_server(
        &self,
        label: &str,
        anon_id: &str,
        host: &str,
        port: u16,
        username: &str,
        auth_type: &str,
        private_key_path: Option<&str>,
        credential_ref: &str,
        expires_at: Option<&str>,
        monthly_price: Option<&str>,
        provider_url: Option<&str>,
        region_tag: Option<&str>,
    ) -> Result<ServerRecord, DbError> {
        let dek = self.require_dek()?;
        let profile = SshLoginProfile {
            host: host.to_string(),
            port,
            username: username.to_string(),
            auth_type: auth_type.to_string(),
            private_key_path: private_key_path.map(ToOwned::to_owned),
            host_key_fingerprint: None,
        };
        let ssh_enc =
            db_crypto::encrypt_ssh_profile(dek, anon_id, &profile).map_err(DbError::Crypto)?;

        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            r#"
            INSERT INTO servers (
              label, anon_id, host, port, username, auth_type, private_key_path,
              credential_ref, host_key_fingerprint, last_status, created_at,
              expires_at, monthly_price, provider_url, region_tag, ssh_profile_enc
            ) VALUES (?1, ?2, ?3, 0, ?3, 'encrypted', NULL, ?4, NULL, 'unknown', ?5, ?6, ?7, ?8, ?9, ?10)
            "#,
            params![
                label,
                anon_id,
                ENCRYPTED_PLACEHOLDER,
                credential_ref,
                now,
                expires_at,
                monthly_price,
                provider_url,
                region_tag,
                ssh_enc,
            ],
        )?;
        let id = self.conn.last_insert_rowid();
        self.get_server(id)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn update_server(
        &self,
        id: i64,
        label: &str,
        host: &str,
        port: u16,
        username: &str,
        auth_type: &str,
        private_key_path: Option<&str>,
        reset_fingerprint: bool,
        expires_at: Option<&str>,
        monthly_price: Option<&str>,
        provider_url: Option<&str>,
        region_tag: Option<&str>,
    ) -> Result<ServerRecord, DbError> {
        let dek = self.require_dek()?;
        let existing = self.get_server(id)?;
        let next_fp = if reset_fingerprint {
            None
        } else {
            existing.host_key_fingerprint
        };

        let profile = SshLoginProfile {
            host: host.to_string(),
            port,
            username: username.to_string(),
            auth_type: auth_type.to_string(),
            private_key_path: private_key_path.map(ToOwned::to_owned),
            host_key_fingerprint: next_fp,
        };
        let ssh_enc = db_crypto::encrypt_ssh_profile(dek, &existing.anon_id, &profile)
            .map_err(DbError::Crypto)?;

        self.conn.execute(
            r#"
            UPDATE servers SET
              label = ?1,
              host = ?2,
              port = 0,
              username = ?2,
              auth_type = 'encrypted',
              private_key_path = NULL,
              host_key_fingerprint = NULL,
              expires_at = ?3,
              monthly_price = ?4,
              provider_url = ?5,
              region_tag = ?6,
              ssh_profile_enc = ?7
            WHERE id = ?8
            "#,
            params![
                label,
                ENCRYPTED_PLACEHOLDER,
                expires_at,
                monthly_price,
                provider_url,
                region_tag,
                ssh_enc,
                id,
            ],
        )?;
        self.get_server(id)
    }

    pub fn list_servers(&self) -> Result<Vec<ServerRecord>, DbError> {
        let _ = self.require_dek()?;
        let mut stmt = self.conn.prepare(
            r#"
            SELECT id, label, anon_id, host, port, username, auth_type, private_key_path,
                   credential_ref, host_key_fingerprint, last_status, last_checked_at, created_at,
                   expires_at, monthly_price, provider_url, region_tag, ssh_profile_enc
            FROM servers
            ORDER BY id ASC
            "#,
        )?;
        let rows = stmt.query_map([], Self::map_raw_server_row)?;
        let mut out = Vec::new();
        for r in rows {
            out.push(self.decrypt_server_row(r?)?);
        }
        Ok(out)
    }

    pub fn get_server(&self, id: i64) -> Result<ServerRecord, DbError> {
        let _ = self.require_dek()?;
        let raw = self
            .conn
            .query_row(
                r#"
                SELECT id, label, anon_id, host, port, username, auth_type, private_key_path,
                       credential_ref, host_key_fingerprint, last_status, last_checked_at, created_at,
                       expires_at, monthly_price, provider_url, region_tag, ssh_profile_enc
                FROM servers WHERE id = ?1
                "#,
                params![id],
                Self::map_raw_server_row,
            )
            .optional()?
            .ok_or_else(|| DbError::NotFound(format!("server #{id}")))?;
        self.decrypt_server_row(raw)
    }

    pub fn delete_server(&self, id: i64) -> Result<ServerRecord, DbError> {
        let server = self.get_server(id)?;
        self.conn
            .execute("DELETE FROM servers WHERE id = ?1", params![id])?;
        Ok(server)
    }

    pub fn update_server_fingerprint(&self, id: i64, fingerprint: &str) -> Result<(), DbError> {
        let dek = self.require_dek()?;
        let existing = self.get_server(id)?;
        let profile = SshLoginProfile {
            host: existing.host,
            port: existing.port,
            username: existing.username,
            auth_type: existing.auth_type,
            private_key_path: existing.private_key_path,
            host_key_fingerprint: Some(fingerprint.to_string()),
        };
        let ssh_enc = db_crypto::encrypt_ssh_profile(dek, &existing.anon_id, &profile)
            .map_err(DbError::Crypto)?;

        self.conn.execute(
            "UPDATE servers SET host_key_fingerprint = NULL, ssh_profile_enc = ?1 WHERE id = ?2",
            params![ssh_enc, id],
        )?;
        Ok(())
    }

    pub fn update_server_status(&self, id: i64, status: &str) -> Result<(), DbError> {
        self.require_unlocked()?;
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            "UPDATE servers SET last_status = ?1, last_checked_at = ?2 WHERE id = ?3",
            params![status, now, id],
        )?;
        Ok(())
    }

    pub fn insert_inspection(
        &self,
        server_id: i64,
        raw_metrics_json: &str,
        sanitized_payload_json: &str,
        llm_decision_json: Option<&str>,
    ) -> Result<InspectionRecord, DbError> {
        self.require_unlocked()?;
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            r#"
            INSERT INTO inspections (
              server_id, raw_metrics_json, sanitized_payload_json, llm_decision_json, created_at
            ) VALUES (?1, ?2, ?3, ?4, ?5)
            "#,
            params![
                server_id,
                raw_metrics_json,
                sanitized_payload_json,
                llm_decision_json,
                now
            ],
        )?;
        let id = self.conn.last_insert_rowid();
        self.get_inspection(id)
    }

    pub fn update_inspection_decision(
        &self,
        inspection_id: i64,
        llm_decision_json: &str,
    ) -> Result<(), DbError> {
        self.require_unlocked()?;
        self.conn.execute(
            "UPDATE inspections SET llm_decision_json = ?1 WHERE id = ?2",
            params![llm_decision_json, inspection_id],
        )?;
        Ok(())
    }

    pub fn get_inspection(&self, id: i64) -> Result<InspectionRecord, DbError> {
        self.require_unlocked()?;
        self.conn
            .query_row(
                r#"
                SELECT id, server_id, raw_metrics_json, sanitized_payload_json, llm_decision_json, created_at
                FROM inspections WHERE id = ?1
                "#,
                params![id],
                |row| {
                    Ok(InspectionRecord {
                        id: row.get(0)?,
                        server_id: row.get(1)?,
                        raw_metrics_json: row.get(2)?,
                        sanitized_payload_json: row.get(3)?,
                        llm_decision_json: row.get(4)?,
                        created_at: row.get(5)?,
                    })
                },
            )
            .optional()?
            .ok_or_else(|| DbError::NotFound(format!("inspection #{id}")))
    }

    pub fn get_latest_inspection(&self, server_id: i64) -> Result<Option<InspectionRecord>, DbError> {
        self.require_unlocked()?;
        self.conn
            .query_row(
                r#"
                SELECT id, server_id, raw_metrics_json, sanitized_payload_json, llm_decision_json, created_at
                FROM inspections
                WHERE server_id = ?1
                ORDER BY id DESC
                LIMIT 1
                "#,
                params![server_id],
                |row| {
                    Ok(InspectionRecord {
                        id: row.get(0)?,
                        server_id: row.get(1)?,
                        raw_metrics_json: row.get(2)?,
                        sanitized_payload_json: row.get(3)?,
                        llm_decision_json: row.get(4)?,
                        created_at: row.get(5)?,
                    })
                },
            )
            .optional()
            .map_err(DbError::from)
    }

    pub fn list_all_inspections(&self, limit: i64) -> Result<Vec<InspectionRecord>, DbError> {
        self.require_unlocked()?;
        let mut stmt = self.conn.prepare(
            r#"
            SELECT id, server_id, raw_metrics_json, sanitized_payload_json, llm_decision_json, created_at
            FROM inspections
            ORDER BY id DESC
            LIMIT ?1
            "#,
        )?;
        let rows = stmt.query_map(params![limit], |row| {
            Ok(InspectionRecord {
                id: row.get(0)?,
                server_id: row.get(1)?,
                raw_metrics_json: row.get(2)?,
                sanitized_payload_json: row.get(3)?,
                llm_decision_json: row.get(4)?,
                created_at: row.get(5)?,
            })
        })?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r?);
        }
        Ok(out)
    }

    pub fn insert_execution_log(
        &self,
        inspection_id: i64,
        command_text: &str,
        blocked_by_guard: bool,
        force_unlocked: bool,
        exit_code: Option<i32>,
        output_excerpt: Option<&str>,
    ) -> Result<ExecutionLogRecord, DbError> {
        self.require_unlocked()?;
        let now = Utc::now().to_rfc3339();
        self.conn.execute(
            r#"
            INSERT INTO execution_logs (
              inspection_id, command_text, blocked_by_guard, force_unlocked, exit_code, output_excerpt, executed_at
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
            "#,
            params![
                inspection_id,
                command_text,
                if blocked_by_guard { 1 } else { 0 },
                if force_unlocked { 1 } else { 0 },
                exit_code,
                output_excerpt,
                now
            ],
        )?;
        let id = self.conn.last_insert_rowid();
        Ok(ExecutionLogRecord {
            id,
            inspection_id,
            server_label: None,
            anon_id: None,
            command_text: command_text.to_string(),
            blocked_by_guard,
            force_unlocked,
            exit_code,
            output_excerpt: output_excerpt.map(ToOwned::to_owned),
            executed_at: now,
        })
    }

    pub fn list_execution_logs(&self, limit: i64) -> Result<Vec<ExecutionLogRecord>, DbError> {
        self.require_unlocked()?;
        let mut stmt = self.conn.prepare(
            r#"
            SELECT e.id, e.inspection_id, s.label, s.anon_id, e.command_text,
                   e.blocked_by_guard, e.force_unlocked, e.exit_code, e.output_excerpt, e.executed_at
            FROM execution_logs e
            LEFT JOIN inspections i ON e.inspection_id = i.id
            LEFT JOIN servers s ON i.server_id = s.id
            ORDER BY e.id DESC
            LIMIT ?1
            "#,
        )?;
        let rows = stmt.query_map(params![limit], |row| {
            Ok(ExecutionLogRecord {
                id: row.get(0)?,
                inspection_id: row.get(1)?,
                server_label: row.get(2)?,
                anon_id: row.get(3)?,
                command_text: row.get(4)?,
                blocked_by_guard: row.get::<_, i64>(5)? != 0,
                force_unlocked: row.get::<_, i64>(6)? != 0,
                exit_code: row.get(7)?,
                output_excerpt: row.get(8)?,
                executed_at: row.get(9)?,
            })
        })?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r?);
        }
        Ok(out)
    }

    pub fn set_setting(&self, key: &str, value: &str) -> Result<(), DbError> {
        self.conn.execute(
            r#"
            INSERT INTO app_settings (key, value) VALUES (?1, ?2)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value
            "#,
            params![key, value],
        )?;
        Ok(())
    }

    pub fn get_setting(&self, key: &str) -> Result<Option<String>, DbError> {
        self.conn
            .query_row(
                "SELECT value FROM app_settings WHERE key = ?1",
                params![key],
                |row| row.get(0),
            )
            .optional()
            .map_err(DbError::from)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn schema_and_crud_work() {
        let db = Database::open_in_memory().unwrap();
        let anon = db.next_anon_id().unwrap();
        assert_eq!(anon, "VPS_01");

        let srv = db
            .insert_server(
                "日本1号",
                &anon,
                "203.0.113.10",
                22,
                "root",
                "password",
                None,
                "cred_vps_01",
                Some("2027-01-15"),
                Some("$5/月"),
                Some("https://console.example.com"),
                Some("日本东京"),
            )
            .unwrap();
        assert_eq!(srv.label, "日本1号");
        assert_eq!(srv.expires_at.as_deref(), Some("2027-01-15"));
        assert_eq!(db.next_anon_id().unwrap(), "VPS_02");

        let updated = db
            .update_server(
                srv.id,
                "日本1号-改",
                "203.0.113.10",
                2222,
                "root",
                "password",
                None,
                true,
                Some("2027-06-01"),
                Some("$6/月"),
                None,
                Some("东京"),
            )
            .unwrap();
        assert_eq!(updated.label, "日本1号-改");
        assert_eq!(updated.port, 2222);
        assert_eq!(updated.expires_at.as_deref(), Some("2027-06-01"));

        let insp = db
            .insert_inspection(srv.id, r#"{"os":"Ubuntu"}"#, r#"{"anon_id":"VPS_01"}"#, None)
            .unwrap();
        db.insert_execution_log(insp.id, "apt update", false, false, Some(0), Some("OK"))
            .unwrap();
        db.insert_execution_log(insp.id, "rm -rf /tmp/x", false, true, Some(0), Some("forced"))
            .unwrap();

        let logs = db.list_execution_logs(20).unwrap();
        assert_eq!(logs.len(), 2);
        assert!(logs[0].force_unlocked);
        assert!(!logs[1].force_unlocked);
        assert_eq!(logs[0].server_label.as_deref(), Some("日本1号-改"));
    }

    #[test]
    fn ssh_login_info_is_encrypted_on_disk_and_legacy_db_migrates_cleanly() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("app.db");

        // 1. Simulate a legacy v0.4 plaintext database on disk
        {
            let conn = Connection::open(&db_path).unwrap();
            conn.execute_batch(
                r#"
                CREATE TABLE servers (
                  id INTEGER PRIMARY KEY AUTOINCREMENT,
                  label TEXT NOT NULL,
                  anon_id TEXT NOT NULL UNIQUE,
                  host TEXT NOT NULL,
                  port INTEGER NOT NULL DEFAULT 22,
                  username TEXT NOT NULL DEFAULT 'root',
                  auth_type TEXT NOT NULL DEFAULT 'password',
                  private_key_path TEXT,
                  credential_ref TEXT NOT NULL,
                  host_key_fingerprint TEXT,
                  last_status TEXT NOT NULL DEFAULT 'unknown',
                  last_checked_at TEXT,
                  created_at TEXT NOT NULL
                );
                INSERT INTO servers (
                  label, anon_id, host, port, username, auth_type, private_key_path,
                  credential_ref, host_key_fingerprint, last_status, created_at
                ) VALUES (
                  '老版本主机', 'VPS_01', '198.51.100.77', 22088, 'legacy_ops', 'private_key',
                  'C:\Users\me\.ssh\secret_id_ed25519', 'server_cred_vps_01',
                  'SHA256:legacyfp1234567890', 'online', '2026-01-01T00:00:00Z'
                );
                "#,
            )
            .unwrap();
        }

        // 2. Open with new encrypted Database: must start locked!
        let mut db = Database::open(&db_path).unwrap();
        assert!(!db.is_unlocked());
        assert!(!db.is_encryption_initialized());
        assert!(db.has_legacy_plaintext_servers());
        assert!(matches!(db.list_servers(), Err(DbError::Locked)));

        // 3. First unlock sets master password, generates random DEK, encrypts legacy rows, and VACUUMs
        let migrated = db.unlock_with_master_password("MasterPass#2026").unwrap();
        assert_eq!(migrated, 1);
        assert!(db.is_unlocked());
        assert!(db.is_encryption_initialized());
        assert!(!db.has_legacy_plaintext_servers());

        let servers = db.list_servers().unwrap();
        assert_eq!(servers.len(), 1);
        assert_eq!(servers[0].host, "198.51.100.77");
        assert_eq!(servers[0].port, 22088);
        assert_eq!(servers[0].username, "legacy_ops");
        assert_eq!(
            servers[0].private_key_path.as_deref(),
            Some(r"C:\Users\me\.ssh\secret_id_ed25519")
        );
        assert_eq!(
            servers[0].host_key_fingerprint.as_deref(),
            Some("SHA256:legacyfp1234567890")
        );

        // 4. Rotate master password & verify lock/unlock lifecycle
        db.change_master_password("MasterPass#2026", "RotatedPass!99")
            .unwrap();
        db.lock();
        assert!(!db.is_unlocked());
        // Locked DB must block ALL data/log/inspection/rotation queries, not just servers
        assert!(matches!(db.list_servers(), Err(DbError::Locked)));
        assert!(matches!(db.list_execution_logs(20), Err(DbError::Locked)));
        assert!(matches!(db.list_all_inspections(20), Err(DbError::Locked)));
        assert!(matches!(db.update_server_status(1, "online"), Err(DbError::Locked)));
        assert!(matches!(
            db.change_master_password("RotatedPass!99", "AnotherPass!88"),
            Err(DbError::Locked)
        ));
        assert!(db.unlock_with_master_password("MasterPass#2026").is_err());
        db.unlock_with_master_password("RotatedPass!99").unwrap();
        assert_eq!(db.list_servers().unwrap()[0].host, "198.51.100.77");
        drop(db);

        // 5. Inspect raw SQLite bytes on disk: NO plaintext IP, username, key path, or fingerprint may remain!
        let raw_bytes = std::fs::read(&db_path).unwrap();
        let raw_lossy = String::from_utf8_lossy(&raw_bytes);
        assert!(!raw_lossy.contains("198.51.100.77"));
        assert!(!raw_lossy.contains("legacy_ops"));
        assert!(!raw_lossy.contains("secret_id_ed25519"));
        assert!(!raw_lossy.contains("SHA256:legacyfp1234567890"));
    }

    #[test]
    fn legacy_short_fallback_password_upgrade_does_not_lock_out_user() {
        let dir = tempfile::tempdir().unwrap();
        let db_path = dir.path().join("legacy_short.db");
        let mut db = Database::open(&db_path).unwrap();
        // Brand-new setup strictly rejects < 6 char password
        assert!(db.unlock_with_master_password("1234").is_err());
        // Pre-existing legacy fallback upgrade path allows verified short password
        assert!(db.unlock_with_master_password_opts("1234", true).is_ok());
        assert!(db.is_unlocked());
    }
}
