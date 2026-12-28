use aes_gcm::{
    aead::{Aead, KeyInit, Payload},
    Aes256Gcm, Nonce,
};
use argon2::Argon2;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use rand::rngs::OsRng;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use zeroize::Zeroizing;

pub const ENCRYPTED_BACKUP_FORMAT: &str = "vps-advisor-encrypted-backup";
const DEK_ENVELOPE_AAD: &[u8] = b"vps-advisor-db-dek-v1";
const BACKUP_PAYLOAD_AAD: &[u8] = b"vps-advisor-backup-v1";
const BACKUP_KEY_ALPHABET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 unambiguous chars (5 bits/char)

/// Envelope stored in SQLite `app_settings` that wraps the random 256-bit DB DEK
/// using a key derived from the user's master password via Argon2id.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DekEnvelope {
    pub version: u8,
    pub kdf: String,
    pub cipher: String,
    pub salt_b64: String,
    pub nonce_b64: String,
    pub wrapped_dek_b64: String,
}

/// Core SSH login credentials/metadata stored exclusively as AES-256-GCM ciphertext in SQLite.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SshLoginProfile {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub auth_type: String,
    pub private_key_path: Option<String>,
    pub host_key_fingerprint: Option<String>,
}

/// Encrypted portable backup format (`.vpsbak`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EncryptedBackupFile {
    pub format: String,
    pub version: u8,
    pub kdf: String,
    pub cipher: String,
    pub salt_b64: String,
    pub nonce_b64: String,
    pub ciphertext_b64: String,
}

fn derive_kek(password: &str, salt: &[u8]) -> Result<Zeroizing<[u8; 32]>, String> {
    let mut key = Zeroizing::new([0u8; 32]);
    Argon2::default()
        .hash_password_into(password.as_bytes(), salt, &mut *key)
        .map_err(|e| format!("密钥派生失败：{e}"))?;
    Ok(key)
}

pub fn validate_master_password_strength(password: &str) -> Result<(), String> {
    if password.trim().chars().count() < 6 {
        return Err("主密码长度至少需要 6 位".to_string());
    }
    Ok(())
}

/// Generate a globally unique credential reference so deleting & re-adding/importing
/// servers can never collide with stale OS keyring or fallback vault entries.
pub fn generate_credential_ref(anon_id: &str) -> String {
    let mut rnd = [0u8; 8];
    OsRng.fill_bytes(&mut rnd);
    let mut hex = String::with_capacity(16);
    for b in rnd {
        use std::fmt::Write;
        let _ = write!(&mut hex, "{b:02x}");
    }
    format!("server_cred_{}_{}", anon_id.to_lowercase(), hex)
}

/// Generate a fresh cryptographically random 256-bit DEK and wrap it with the user's master password.
pub fn create_dek_envelope(
    master_password: &str,
) -> Result<(DekEnvelope, Zeroizing<[u8; 32]>), String> {
    create_dek_envelope_with_options(master_password, true)
}

/// Generate a fresh random 256-bit DEK; when upgrading a pre-existing legacy fallback `vault.enc`
/// that already validated a shorter password, `enforce_strength` may be `false` to prevent lockout.
pub fn create_dek_envelope_with_options(
    master_password: &str,
    enforce_strength: bool,
) -> Result<(DekEnvelope, Zeroizing<[u8; 32]>), String> {
    if enforce_strength {
        validate_master_password_strength(master_password)?;
    } else if master_password.trim().is_empty() {
        return Err("主密码不能为空".to_string());
    }
    let mut dek = Zeroizing::new([0u8; 32]);
    OsRng.fill_bytes(&mut *dek);
    let envelope = wrap_dek_with_password_opts(&dek, master_password, enforce_strength)?;
    Ok((envelope, dek))
}

/// Wrap an existing 256-bit random DEK with a new master password (used for initial setup and password rotation).
pub fn wrap_dek_with_password(
    dek: &[u8; 32],
    master_password: &str,
) -> Result<DekEnvelope, String> {
    wrap_dek_with_password_opts(dek, master_password, true)
}

fn wrap_dek_with_password_opts(
    dek: &[u8; 32],
    master_password: &str,
    enforce_strength: bool,
) -> Result<DekEnvelope, String> {
    if enforce_strength {
        validate_master_password_strength(master_password)?;
    } else if master_password.trim().is_empty() {
        return Err("主密码不能为空".to_string());
    }
    let mut salt = [0u8; 16];
    let mut nonce_bytes = [0u8; 12];
    OsRng.fill_bytes(&mut salt);
    OsRng.fill_bytes(&mut nonce_bytes);

    let kek = derive_kek(master_password, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&*kek).map_err(|e| format!("初始化加密器失败：{e}"))?;
    let wrapped = cipher
        .encrypt(
            Nonce::from_slice(&nonce_bytes),
            Payload {
                msg: dek.as_slice(),
                aad: DEK_ENVELOPE_AAD,
            },
        )
        .map_err(|e| format!("封装随机密钥失败：{e}"))?;

    Ok(DekEnvelope {
        version: 1,
        kdf: "argon2id".to_string(),
        cipher: "aes-256-gcm".to_string(),
        salt_b64: B64.encode(salt),
        nonce_b64: B64.encode(nonce_bytes),
        wrapped_dek_b64: B64.encode(wrapped),
    })
}

/// Unwrap the 256-bit random DEK from `DekEnvelope` using the user's master password.
pub fn unwrap_dek_envelope(
    envelope: &DekEnvelope,
    master_password: &str,
) -> Result<Zeroizing<[u8; 32]>, String> {
    if master_password.trim().is_empty() {
        return Err("请输入数据库主密码".to_string());
    }
    if envelope.version != 1 {
        return Err(format!("不支持的数据库密钥信封版本：{}", envelope.version));
    }
    let salt = B64
        .decode(&envelope.salt_b64)
        .map_err(|_| "数据库密钥信封已损坏（salt 无效）".to_string())?;
    let nonce_bytes = B64
        .decode(&envelope.nonce_b64)
        .map_err(|_| "数据库密钥信封已损坏（nonce 无效）".to_string())?;
    if nonce_bytes.len() != 12 {
        return Err("数据库密钥信封已损坏（nonce 长度错误）".to_string());
    }
    let wrapped = B64
        .decode(&envelope.wrapped_dek_b64)
        .map_err(|_| "数据库密钥信封已损坏（ciphertext 无效）".to_string())?;

    let kek = derive_kek(master_password, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&*kek).map_err(|e| format!("初始化解密器失败：{e}"))?;
    let plain = Zeroizing::new(
        cipher
            .decrypt(
                Nonce::from_slice(&nonce_bytes),
                Payload {
                    msg: wrapped.as_slice(),
                    aad: DEK_ENVELOPE_AAD,
                },
            )
            .map_err(|_| "数据库主密码错误或密钥信封已损坏".to_string())?,
    );
    if plain.len() != 32 {
        return Err("解包后的随机密钥长度异常".to_string());
    }
    let mut dek = Zeroizing::new([0u8; 32]);
    dek.copy_from_slice(&plain);
    Ok(dek)
}

/// Encrypt core SSH login metadata with AES-256-GCM bound to `anon_id` via AAD.
pub fn encrypt_ssh_profile(
    dek: &[u8; 32],
    anon_id: &str,
    profile: &SshLoginProfile,
) -> Result<String, String> {
    let plaintext = Zeroizing::new(
        serde_json::to_vec(profile).map_err(|e| format!("序列化 SSH 登录信息失败：{e}"))?,
    );
    let mut nonce_bytes = [0u8; 12];
    OsRng.fill_bytes(&mut nonce_bytes);

    let aad = format!("ssh_profile_v1:{anon_id}");
    let cipher = Aes256Gcm::new_from_slice(dek).map_err(|e| format!("初始化加密器失败：{e}"))?;
    let ciphertext = cipher
        .encrypt(
            Nonce::from_slice(&nonce_bytes),
            Payload {
                msg: plaintext.as_slice(),
                aad: aad.as_bytes(),
            },
        )
        .map_err(|e| format!("加密 SSH 登录信息失败：{e}"))?;

    Ok(format!(
        "enc:v1:{}:{}",
        B64.encode(nonce_bytes),
        B64.encode(ciphertext)
    ))
}

/// Decrypt core SSH login metadata and verify integrity + row AAD binding.
pub fn decrypt_ssh_profile(
    dek: &[u8; 32],
    anon_id: &str,
    encoded: &str,
) -> Result<SshLoginProfile, String> {
    let rest = encoded
        .strip_prefix("enc:v1:")
        .ok_or_else(|| "SSH 加密记录格式无效".to_string())?;
    let Some((nonce_b64, ct_b64)) = rest.split_once(':') else {
        return Err("SSH 加密记录结构不完整".to_string());
    };
    let nonce_bytes = B64
        .decode(nonce_b64)
        .map_err(|_| "SSH 加密记录 nonce 无效".to_string())?;
    if nonce_bytes.len() != 12 {
        return Err("SSH 加密记录 nonce 长度错误".to_string());
    }
    let ciphertext = B64
        .decode(ct_b64)
        .map_err(|_| "SSH 加密记录密文损坏".to_string())?;

    let aad = format!("ssh_profile_v1:{anon_id}");
    let cipher = Aes256Gcm::new_from_slice(dek).map_err(|e| format!("初始化解密器失败：{e}"))?;
    let plaintext = Zeroizing::new(
        cipher
            .decrypt(
                Nonce::from_slice(&nonce_bytes),
                Payload {
                    msg: ciphertext.as_slice(),
                    aad: aad.as_bytes(),
                },
            )
            .map_err(|_| "无法解密 SSH 登录信息（密钥不匹配或记录被篡改）".to_string())?,
    );

    serde_json::from_slice(&plaintext).map_err(|e| format!("反序列化 SSH 登录信息失败：{e}"))
}

/// Generate a human-readable, high-entropy (~100-bit) random secret key for encrypted `.vpsbak` backups.
pub fn generate_random_backup_key() -> String {
    let mut raw = [0u8; 20];
    OsRng.fill_bytes(&mut raw);
    let chars: Vec<char> = raw
        .iter()
        .map(|b| BACKUP_KEY_ALPHABET[(b & 0x1f) as usize] as char)
        .collect();
    format!(
        "VPS-{}-{}-{}-{}",
        chars[0..5].iter().collect::<String>(),
        chars[5..10].iter().collect::<String>(),
        chars[10..15].iter().collect::<String>(),
        chars[15..20].iter().collect::<String>()
    )
}

/// Encrypt an exported backup JSON string into an authenticated `.vpsbak` JSON envelope.
pub fn encrypt_backup_payload(plaintext_json: &str, secret: &str) -> Result<String, String> {
    let trimmed = secret.trim();
    if trimmed.chars().count() < 6 {
        return Err("备份加密密钥/口令长度至少需要 6 位".to_string());
    }

    let mut salt = [0u8; 16];
    let mut nonce_bytes = [0u8; 12];
    OsRng.fill_bytes(&mut salt);
    OsRng.fill_bytes(&mut nonce_bytes);

    let key = derive_kek(trimmed, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&*key).map_err(|e| format!("初始化备份加密器失败：{e}"))?;
    let ciphertext = cipher
        .encrypt(
            Nonce::from_slice(&nonce_bytes),
            Payload {
                msg: plaintext_json.as_bytes(),
                aad: BACKUP_PAYLOAD_AAD,
            },
        )
        .map_err(|e| format!("加密备份数据失败：{e}"))?;

    let envelope = EncryptedBackupFile {
        format: ENCRYPTED_BACKUP_FORMAT.to_string(),
        version: 1,
        kdf: "argon2id".to_string(),
        cipher: "aes-256-gcm".to_string(),
        salt_b64: B64.encode(salt),
        nonce_b64: B64.encode(nonce_bytes),
        ciphertext_b64: B64.encode(ciphertext),
    };
    serde_json::to_string_pretty(&envelope).map_err(|e| format!("序列化加密备份失败：{e}"))
}

/// Decrypt an `.vpsbak` encrypted backup file back into plaintext JSON.
pub fn decrypt_backup_payload(raw_json: &str, secret: &str) -> Result<String, String> {
    let trimmed_secret = secret.trim();
    if trimmed_secret.is_empty() {
        return Err("请输入导出时设置的备份密钥或密码".to_string());
    }

    let cleaned = raw_json.trim_start_matches('\u{feff}').trim();
    let envelope: EncryptedBackupFile =
        serde_json::from_str(cleaned).map_err(|_| "所选文件不是有效的加密备份 (.vpsbak)".to_string())?;
    if envelope.format != ENCRYPTED_BACKUP_FORMAT || envelope.version != 1 {
        return Err("不支持的加密备份文件格式或版本".to_string());
    }

    let salt = B64
        .decode(&envelope.salt_b64)
        .map_err(|_| "加密备份文件已损坏（salt 无效）".to_string())?;
    let nonce_bytes = B64
        .decode(&envelope.nonce_b64)
        .map_err(|_| "加密备份文件已损坏（nonce 无效）".to_string())?;
    if nonce_bytes.len() != 12 {
        return Err("加密备份文件已损坏（nonce 长度错误）".to_string());
    }
    let ciphertext = B64
        .decode(&envelope.ciphertext_b64)
        .map_err(|_| "加密备份文件已损坏（ciphertext 无效）".to_string())?;

    let key = derive_kek(trimmed_secret, &salt)?;
    let cipher = Aes256Gcm::new_from_slice(&*key).map_err(|e| format!("初始化备份解密器失败：{e}"))?;
    let plaintext = Zeroizing::new(
        cipher
            .decrypt(
                Nonce::from_slice(&nonce_bytes),
                Payload {
                    msg: ciphertext.as_slice(),
                    aad: BACKUP_PAYLOAD_AAD,
                },
            )
            .map_err(|_| "备份密钥错误或加密备份文件已损坏".to_string())?,
    );

    String::from_utf8(plaintext.to_vec()).map_err(|_| "解密后的备份内容不是有效 UTF-8 文本".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dek_envelope_and_ssh_profile_encryption_prevent_tampering_and_swap() {
        let (env, dek) = create_dek_envelope("MyStrongMaster!2026").unwrap();
        let unwrapped = unwrap_dek_envelope(&env, "MyStrongMaster!2026").unwrap();
        assert_eq!(*dek, *unwrapped);
        assert!(unwrap_dek_envelope(&env, "WrongMasterPass").is_err());

        // Rotating master password preserves the exact same random DEK
        let env2 = wrap_dek_with_password(&dek, "NewMasterPass#2027").unwrap();
        let unwrapped2 = unwrap_dek_envelope(&env2, "NewMasterPass#2027").unwrap();
        assert_eq!(*dek, *unwrapped2);

        let profile = SshLoginProfile {
            host: "203.0.113.88".into(),
            port: 22022,
            username: "opsadmin".into(),
            auth_type: "private_key".into(),
            private_key_path: Some(r"C:\Users\demo\.ssh\id_ed25519".into()),
            host_key_fingerprint: Some("SHA256:abcdef123456".into()),
        };

        let ct = encrypt_ssh_profile(&dek, "VPS_01", &profile).unwrap();
        assert!(ct.starts_with("enc:v1:"));
        assert!(!ct.contains("203.0.113.88"));
        assert!(!ct.contains("22022"));
        assert!(!ct.contains("opsadmin"));
        assert!(!ct.contains("id_ed25519"));

        let dec = decrypt_ssh_profile(&dek, "VPS_01", &ct).unwrap();
        assert_eq!(dec, profile);

        // Cross-row ciphertext swap must fail AAD verification
        assert!(decrypt_ssh_profile(&dek, "VPS_02", &ct).is_err());
    }

    #[test]
    fn encrypted_backup_roundtrip_and_wrong_key_rejection() {
        let key = generate_random_backup_key();
        assert!(key.starts_with("VPS-"));
        assert_eq!(key.len(), 27); // VPS-XXXXX-XXXXX-XXXXX-XXXXX

        let sample_json = r#"{"servers":[{"label":"日本1号","host":"203.0.113.10","port":22022}]}"#;
        let encrypted = encrypt_backup_payload(sample_json, &key).unwrap();
        assert!(encrypted.contains(ENCRYPTED_BACKUP_FORMAT));
        assert!(!encrypted.contains("203.0.113.10"));
        assert!(!encrypted.contains("22022"));
        assert!(!encrypted.contains("日本1号"));

        let decrypted = decrypt_backup_payload(&encrypted, &key).unwrap();
        assert_eq!(decrypted, sample_json);
        assert!(decrypt_backup_payload(&encrypted, "VPS-WRONG-KEY00-00000-00000").is_err());
    }
}
