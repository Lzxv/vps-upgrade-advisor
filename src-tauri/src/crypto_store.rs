use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use argon2::Argon2;
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use thiserror::Error;
use zeroize::Zeroizing;

const SERVICE_NAME: &str = "com.local.vps-upgrade-advisor";
const VAULT_PROBE_KEY: &str = "__keyring_probe__";
const LLM_KEY_READ_CHECK: &str = "llm_api_key";

#[derive(Debug, Error)]
pub enum CryptoError {
    #[error("凭据存储未解锁，请先设置或输入本地主密码")]
    VaultLocked,
    #[error("主密码错误或加密文件已损坏")]
    DecryptFailed,
    #[error("IO 错误: {0}")]
    Io(#[from] std::io::Error),
    #[error("序列化错误: {0}")]
    Serde(#[from] serde_json::Error),
    #[error("加密错误: {0}")]
    Crypto(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct EncryptedVaultFile {
    version: u8,
    salt_b64: String,
    nonce_b64: String,
    ciphertext_b64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StorageStatus {
    pub backend: String, // "system_keyring" | "encrypted_file"
    pub vault_unlocked: bool,
    pub vault_initialized: bool,
    pub data_dir: String,
}

pub struct CryptoStore {
    vault_path: PathBuf,
    use_system_keyring: bool,
    master_password: Option<Zeroizing<String>>,
}

impl CryptoStore {
    pub fn new<P: AsRef<Path>>(data_dir: P) -> Self {
        let vault_path = data_dir.as_ref().join("vault.enc");
        // If user already initialized a local encrypted vault file, prefer it directly
        // without touching OS keyring on startup.
        let use_system_keyring = if vault_path.exists() {
            false
        } else {
            Self::probe_system_keyring()
        };
        Self {
            vault_path,
            use_system_keyring,
            master_password: None,
        }
    }

    pub fn new_file_only<P: AsRef<Path>>(vault_path: P, master_password: &str) -> Self {
        Self {
            vault_path: vault_path.as_ref().to_path_buf(),
            use_system_keyring: false,
            master_password: Some(Zeroizing::new(master_password.to_string())),
        }
    }

    fn probe_system_keyring() -> bool {
        // First try a non-mutating read check: if an entry already exists in OS keyring,
        // we avoid creating/deleting any probe credential on startup.
        if let Ok(existing_entry) = keyring::Entry::new(SERVICE_NAME, LLM_KEY_READ_CHECK) {
            if existing_entry.get_password().is_ok() {
                return true;
            }
        }
        let Ok(entry) = keyring::Entry::new(SERVICE_NAME, VAULT_PROBE_KEY) else {
            return false;
        };
        if entry.set_password("ok").is_ok() {
            let _ = entry.delete_credential();
            true
        } else {
            false
        }
    }

    pub fn status(&self) -> StorageStatus {
        let data_dir = self
            .vault_path
            .parent()
            .map(|p| p.display().to_string())
            .unwrap_or_default();
        StorageStatus {
            backend: if self.use_system_keyring {
                "system_keyring".to_string()
            } else {
                "encrypted_file".to_string()
            },
            vault_unlocked: self.use_system_keyring || self.master_password.is_some(),
            vault_initialized: self.use_system_keyring || self.vault_path.exists(),
            data_dir,
        }
    }

    pub fn unlock_fallback_vault(&mut self, master_password: &str) -> Result<(), CryptoError> {
        if master_password.trim().is_empty() {
            return Err(CryptoError::Crypto("主密码不能为空".into()));
        }
        if self.vault_path.exists() {
            let _ = self.read_vault_map(master_password)?;
        } else {
            self.write_vault_map(master_password, &HashMap::new())?;
        }
        self.master_password = Some(Zeroizing::new(master_password.to_string()));
        Ok(())
    }

    /// Immediately wipe the cached master password from memory and lock the fallback vault.
    pub fn lock_fallback_vault(&mut self) {
        self.master_password = None;
    }

    pub fn uses_fallback_file(&self) -> bool {
        !self.use_system_keyring
    }

    /// Re-encrypt the fallback `vault.enc` with a new master password (used when rotating master password).
    pub fn rotate_fallback_master_password(
        &mut self,
        current_password: &str,
        new_password: &str,
    ) -> Result<(), CryptoError> {
        if self.use_system_keyring {
            return Ok(());
        }
        if new_password.trim().is_empty() {
            return Err(CryptoError::Crypto("新主密码不能为空".into()));
        }
        let mut map = if self.vault_path.exists() {
            self.read_vault_map(current_password)?
        } else {
            HashMap::new()
        };
        let res = self.write_vault_map(new_password, &map);
        for v in map.values_mut() {
            zeroize::Zeroize::zeroize(v);
        }
        res?;
        self.master_password = Some(Zeroizing::new(new_password.to_string()));
        Ok(())
    }

    pub fn set_secret(&self, key: &str, secret: &str) -> Result<(), CryptoError> {
        if self.use_system_keyring {
            if let Ok(entry) = keyring::Entry::new(SERVICE_NAME, key) {
                if entry.set_password(secret).is_ok() {
                    return Ok(());
                }
            }
        }
        let mp = self
            .master_password
            .as_deref()
            .map(String::as_str)
            .ok_or(CryptoError::VaultLocked)?;
        let mut map = if self.vault_path.exists() {
            self.read_vault_map(mp)?
        } else {
            HashMap::new()
        };
        map.insert(key.to_string(), secret.to_string());
        let res = self.write_vault_map(mp, &map);
        for v in map.values_mut() {
            zeroize::Zeroize::zeroize(v);
        }
        res
    }

    pub fn get_secret(&self, key: &str) -> Result<Option<String>, CryptoError> {
        if self.use_system_keyring {
            if let Ok(entry) = keyring::Entry::new(SERVICE_NAME, key) {
                match entry.get_password() {
                    Ok(v) => return Ok(Some(v)),
                    Err(keyring::Error::NoEntry) => return Ok(None),
                    Err(_) => {}
                }
            }
        }
        let mp = self
            .master_password
            .as_deref()
            .map(String::as_str)
            .ok_or(CryptoError::VaultLocked)?;
        if !self.vault_path.exists() {
            return Ok(None);
        }
        let mut map = self.read_vault_map(mp)?;
        let out = map.get(key).cloned();
        for v in map.values_mut() {
            zeroize::Zeroize::zeroize(v);
        }
        Ok(out)
    }

    pub fn delete_secret(&self, key: &str) -> Result<(), CryptoError> {
        if self.use_system_keyring {
            if let Ok(entry) = keyring::Entry::new(SERVICE_NAME, key) {
                let _ = entry.delete_credential();
                return Ok(());
            }
        }
        let mp = self
            .master_password
            .as_deref()
            .map(String::as_str)
            .ok_or(CryptoError::VaultLocked)?;
        if !self.vault_path.exists() {
            return Ok(());
        }
        let mut map = self.read_vault_map(mp)?;
        map.remove(key);
        let res = self.write_vault_map(mp, &map);
        for v in map.values_mut() {
            zeroize::Zeroize::zeroize(v);
        }
        res
    }

    fn derive_key(master_password: &str, salt: &[u8]) -> Result<Zeroizing<[u8; 32]>, CryptoError> {
        let mut key = Zeroizing::new([0u8; 32]);
        Argon2::default()
            .hash_password_into(master_password.as_bytes(), salt, &mut *key)
            .map_err(|e| CryptoError::Crypto(e.to_string()))?;
        Ok(key)
    }

    fn write_vault_map(
        &self,
        master_password: &str,
        map: &HashMap<String, String>,
    ) -> Result<(), CryptoError> {
        if let Some(parent) = self.vault_path.parent() {
            fs::create_dir_all(parent)?;
        }
        let mut salt = [0u8; 16];
        let mut nonce_bytes = [0u8; 12];
        rand::rngs::OsRng.fill_bytes(&mut salt);
        rand::rngs::OsRng.fill_bytes(&mut nonce_bytes);

        let key = Self::derive_key(master_password, &salt)?;
        let cipher =
            Aes256Gcm::new_from_slice(&*key).map_err(|e| CryptoError::Crypto(e.to_string()))?;
        let plaintext = Zeroizing::new(serde_json::to_vec(map)?);
        let ciphertext = cipher
            .encrypt(Nonce::from_slice(&nonce_bytes), plaintext.as_slice())
            .map_err(|e| CryptoError::Crypto(e.to_string()))?;

        let file_obj = EncryptedVaultFile {
            version: 1,
            salt_b64: B64.encode(salt),
            nonce_b64: B64.encode(nonce_bytes),
            ciphertext_b64: B64.encode(ciphertext),
        };
        let encoded = serde_json::to_string_pretty(&file_obj)?;

        // Atomic write via temporary file + fsync + rename so crashes never corrupt vault.enc
        let tmp_path = self.vault_path.with_extension("enc.tmp");
        let write_atomic = (|| -> std::io::Result<()> {
            #[cfg(unix)]
            {
                use std::os::unix::fs::OpenOptionsExt;
                let mut tmp_file = fs::OpenOptions::new()
                    .create(true)
                    .truncate(true)
                    .write(true)
                    .mode(0o600)
                    .open(&tmp_path)?;
                tmp_file.write_all(encoded.as_bytes())?;
                tmp_file.sync_all()?;
            }
            #[cfg(not(unix))]
            {
                let mut tmp_file = fs::File::create(&tmp_path)?;
                tmp_file.write_all(encoded.as_bytes())?;
                tmp_file.sync_all()?;
            }
            fs::rename(&tmp_path, &self.vault_path)
        })();

        if let Err(err) = write_atomic {
            let _ = fs::remove_file(&tmp_path);
            // Windows AV/indexer can briefly lock target file during rename; fall back to direct sync write
            let mut f = fs::File::create(&self.vault_path).map_err(|_| err)?;
            f.write_all(encoded.as_bytes())?;
            f.sync_all()?;
        }

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = fs::set_permissions(&self.vault_path, fs::Permissions::from_mode(0o600));
        }

        Ok(())
    }

    fn read_vault_map(
        &self,
        master_password: &str,
    ) -> Result<HashMap<String, String>, CryptoError> {
        let content = fs::read_to_string(&self.vault_path)?;
        let file_obj: EncryptedVaultFile = serde_json::from_str(&content)?;
        if file_obj.version != 1 {
            return Err(CryptoError::DecryptFailed);
        }
        let salt = B64
            .decode(file_obj.salt_b64)
            .map_err(|_| CryptoError::DecryptFailed)?;
        if salt.len() < 8 {
            return Err(CryptoError::DecryptFailed);
        }
        let nonce_bytes = B64
            .decode(file_obj.nonce_b64)
            .map_err(|_| CryptoError::DecryptFailed)?;
        if nonce_bytes.len() != 12 {
            return Err(CryptoError::DecryptFailed);
        }
        let ciphertext = B64
            .decode(file_obj.ciphertext_b64)
            .map_err(|_| CryptoError::DecryptFailed)?;

        let key = Self::derive_key(master_password, &salt)?;
        let cipher =
            Aes256Gcm::new_from_slice(&*key).map_err(|e| CryptoError::Crypto(e.to_string()))?;
        let plaintext = Zeroizing::new(
            cipher
                .decrypt(Nonce::from_slice(&nonce_bytes), ciphertext.as_ref())
                .map_err(|_| CryptoError::DecryptFailed)?,
        );
        let map: HashMap<String, String> = serde_json::from_slice(&plaintext)?;
        Ok(map)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn fallback_vault_encrypts_atomically_locks_and_rejects_wrong_password() {
        let dir = tempdir().unwrap();
        let vault_path = dir.path().join("vault.enc");

        let mut store = CryptoStore::new_file_only(&vault_path, "strong-master-pass");
        store.set_secret("cred_vps_01", "s3cr3t-ssh-pw").unwrap();

        // Temp file must be cleaned up after atomic rename
        assert!(!vault_path.with_extension("enc.tmp").exists());

        // Raw file must never contain plaintext secret
        let raw_file = fs::read_to_string(&vault_path).unwrap();
        assert!(!raw_file.contains("s3cr3t-ssh-pw"));

        // Correct password reads it back
        assert_eq!(
            store.get_secret("cred_vps_01").unwrap().as_deref(),
            Some("s3cr3t-ssh-pw")
        );

        // Manual lock wipes master password and blocks reads until unlocked again
        store.lock_fallback_vault();
        assert!(!store.status().vault_unlocked);
        assert!(matches!(
            store.get_secret("cred_vps_01"),
            Err(CryptoError::VaultLocked)
        ));
        store.unlock_fallback_vault("strong-master-pass").unwrap();
        assert!(store.status().vault_unlocked);

        // Wrong password fails cleanly
        let mut wrong = CryptoStore::new_file_only(&vault_path, "wrong-pass");
        assert!(wrong.unlock_fallback_vault("wrong-pass").is_err());

        // Corrupted short nonce must return DecryptFailed instead of panicking
        let bad_vault = dir.path().join("bad_vault.enc");
        fs::write(
            &bad_vault,
            r#"{"version":1,"salt_b64":"MTIzNDU2Nzg5MDEyMzQ1Ng==","nonce_b64":"MTIz","ciphertext_b64":"YWJjZA=="}"#,
        )
        .unwrap();
        let mut bad_store = CryptoStore::new_file_only(&bad_vault, "strong-master-pass");
        assert!(matches!(
            bad_store.unlock_fallback_vault("strong-master-pass"),
            Err(CryptoError::DecryptFailed)
        ));
    }
}
