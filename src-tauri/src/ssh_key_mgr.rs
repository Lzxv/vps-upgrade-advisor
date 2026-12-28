use crate::ssh_client::{self, SshTarget};
use base64::{engine::general_purpose::STANDARD as B64, Engine};
use rand::rngs::OsRng;
use rand::RngCore;
use russh_keys::key::PublicKey;
use russh_keys::PublicKeyBase64;
use serde::{Deserialize, Serialize};
use ssh_key::{Algorithm, HashAlg, LineEnding, PrivateKey};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::Duration;

/// Maximum permitted private key file size (256 KB) to guard against accidentally
/// picking huge non-key files and prevent unnecessary memory usage.
pub const MAX_PRIVATE_KEY_BYTES: u64 = 256 * 1024;

#[derive(Debug, Clone)]
pub struct PreparedKeyMaterial {
    pub private_key_path: PathBuf,
    pub public_key_path: Option<PathBuf>,
    pub public_key_line: String,
    pub fingerprint: String,
    pub generated: bool,
}

#[derive(Debug, Clone)]
pub struct DeployKeyOutcome {
    pub password_auth_status: String, // "yes" | "no" | "unknown"
    pub home_dir_writable: bool,
}

#[derive(Debug, Clone)]
pub struct BundledKeyBackup {
    pub filename: String,
    pub private_key_pem: String,
    pub public_key_pem: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DisablePasswordAuthOutcome {
    pub effective_password_auth: String,
    pub backup_path: Option<String>,
    pub config_mode: String, // "dropin" | "main_config"
    pub message: String,
}

/// Default directory where per-server Ed25519 keys are stored:
/// `%USERPROFILE%\.ssh\vps-advisor` on Windows or `~/.ssh/vps-advisor` on Linux/macOS.
pub fn default_key_storage_dir(fallback_data_dir: &Path) -> PathBuf {
    if let Some(home) = dirs::home_dir() {
        home.join(".ssh").join("vps-advisor")
    } else {
        fallback_data_dir.join("ssh_keys")
    }
}

/// Format any `russh_keys::key::PublicKey` into a canonical single-line OpenSSH `authorized_keys` entry.
/// Crucially normalizes RSA algorithm names (`rsa-sha2-512` / `rsa-sha2-256`) back to `ssh-rsa`
/// as required by OpenSSH `authorized_keys`.
pub fn format_authorized_key_line(pubkey: &PublicKey, comment: &str) -> String {
    let key_type = match pubkey {
        PublicKey::Ed25519(_) => "ssh-ed25519",
        PublicKey::RSA { .. } => "ssh-rsa",
        PublicKey::EC { key } => key.algorithm(),
    };
    let b64 = pubkey.public_key_base64();
    let clean_comment: String = comment
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '@' | '.'))
        .take(48)
        .collect();
    if clean_comment.is_empty() {
        format!("{key_type} {b64}")
    } else {
        format!("{key_type} {b64} {clean_comment}")
    }
}

/// Validate that a public key line is a safe single-line OpenSSH authorized_keys entry.
pub fn validate_public_key_line(line: &str) -> Result<String, String> {
    let trimmed = line.trim();
    if trimmed.is_empty() || trimmed.contains('\n') || trimmed.contains('\r') {
        return Err("生成的公钥格式异常（包含换行或为空）".to_string());
    }
    let mut parts = trimmed.split_whitespace();
    let Some(algo) = parts.next() else {
        return Err("公钥缺少算法标识".to_string());
    };
    let Some(blob) = parts.next() else {
        return Err("公钥缺少密钥体".to_string());
    };
    if !matches!(
        algo,
        "ssh-ed25519"
            | "ssh-rsa"
            | "ecdsa-sha2-nistp256"
            | "ecdsa-sha2-nistp384"
            | "ecdsa-sha2-nistp521"
    ) {
        return Err(format!("不支持的 SSH 公钥类型：{algo}"));
    }
    if blob.len() < 32
        || !blob
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'='))
    {
        return Err("公钥 Base64 数据格式无效".to_string());
    }
    Ok(trimmed.to_string())
}

fn random_hex_suffix(bytes_len: usize) -> String {
    let mut rnd = vec![0u8; bytes_len];
    OsRng.fill_bytes(&mut rnd);
    let mut out = String::with_capacity(bytes_len * 2);
    for b in rnd {
        use std::fmt::Write as _;
        let _ = write!(&mut out, "{b:02x}");
    }
    out
}

fn write_private_key_secure(path: &Path, content: &[u8]) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建密钥目录失败：{e}"))?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = fs::set_permissions(parent, fs::Permissions::from_mode(0o700));
            if let Some(ssh_parent) = parent.parent() {
                if ssh_parent.file_name().and_then(|n| n.to_str()) == Some(".ssh") {
                    let _ = fs::set_permissions(ssh_parent, fs::Permissions::from_mode(0o700));
                }
            }
        }
    }

    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        let mut f = OpenOptions::new()
            .create_new(true)
            .write(true)
            .mode(0o600)
            .open(path)
            .map_err(|e| format!("创建私钥文件失败：{e}"))?;
        f.write_all(content)
            .map_err(|e| format!("写入私钥文件失败：{e}"))?;
        f.sync_all()
            .map_err(|e| format!("刷盘私钥文件失败：{e}"))?;
    }

    #[cfg(not(unix))]
    {
        let mut f = OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(path)
            .map_err(|e| format!("创建私钥文件失败：{e}"))?;
        f.write_all(content)
            .map_err(|e| format!("写入私钥文件失败：{e}"))?;
        f.sync_all()
            .map_err(|e| format!("刷盘私钥文件失败：{e}"))?;
        // Tighten Windows NTFS ACL (best-effort) with Full Control (F) for the current user only:
        // grants Read + Write + Delete (so cleanup/rename works) while removing inherited ACLs
        // so Windows OpenSSH trusts the key file.
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            if let Ok(user) = std::env::var("USERNAME") {
                let u = user.trim();
                if !u.is_empty() {
                    let principal = match std::env::var("USERDOMAIN") {
                        Ok(dom) if !dom.trim().is_empty() => format!("{}\\{}", dom.trim(), u),
                        _ => u.to_string(),
                    };
                    let ok = std::process::Command::new("icacls")
                        .arg(path)
                        .arg("/inheritance:r")
                        .arg("/grant:r")
                        .arg(format!("{principal}:(F)"))
                        .creation_flags(CREATE_NO_WINDOW)
                        .output()
                        .map(|o| o.status.success())
                        .unwrap_or(false);
                    if !ok && principal != u {
                        let _ = std::process::Command::new("icacls")
                            .arg(path)
                            .arg("/inheritance:r")
                            .arg("/grant:r")
                            .arg(format!("{u}:(F)"))
                            .creation_flags(CREATE_NO_WINDOW)
                            .output();
                    }
                }
            }
        }
    }

    Ok(())
}

/// Generate a dedicated, per-server Ed25519 OpenSSH keypair and persist it securely on disk.
pub fn generate_ed25519_keypair(
    key_dir: &Path,
    anon_id: &str,
    passphrase: Option<&str>,
) -> Result<PreparedKeyMaterial, String> {
    let suffix = random_hex_suffix(4);

    let safe_anon: String = anon_id
        .to_ascii_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect();
    let base_name = format!(
        "{}_{}_ed25519",
        if safe_anon.is_empty() { "vps" } else { &safe_anon },
        suffix
    );
    let comment = format!("vps-advisor-{safe_anon}-{suffix}");

    let mut private_key = PrivateKey::random(&mut OsRng, Algorithm::Ed25519)
        .map_err(|e| format!("生成 Ed25519 密钥对失败：{e}"))?;
    private_key.set_comment(comment.clone());

    let fingerprint = private_key.fingerprint(HashAlg::Sha256).to_string();
    let pub_line = validate_public_key_line(
        &private_key
            .public_key()
            .to_openssh()
            .map_err(|e| format!("导出 OpenSSH 公钥失败：{e}"))?,
    )?;

    let key_to_encode = match passphrase.map(str::trim).filter(|s| !s.is_empty()) {
        Some(pw) => private_key
            .encrypt(&mut OsRng, pw)
            .map_err(|e| format!("使用口令加密私钥失败：{e}"))?,
        None => private_key,
    };

    let pem = key_to_encode
        .to_openssh(LineEnding::LF)
        .map_err(|e| format!("编码 OpenSSH 私钥 PEM 失败：{e}"))?;

    let priv_path = key_dir.join(&base_name);
    let pub_path = key_dir.join(format!("{base_name}.pub"));

    write_private_key_secure(&priv_path, pem.as_bytes())?;
    if let Err(e) = fs::write(&pub_path, format!("{pub_line}\n")) {
        let _ = fs::remove_file(&priv_path);
        return Err(format!("写入公钥文件失败：{e}"));
    }

    // Verify our generated key loads cleanly through russh_keys before touching any VPS
    let clean_pw = passphrase.map(str::trim).filter(|s| !s.is_empty());
    if let Err(e) = russh_keys::load_secret_key(&priv_path, clean_pw) {
        let _ = fs::remove_file(&priv_path);
        let _ = fs::remove_file(&pub_path);
        return Err(format!("自检新生成的私钥失败：{e}"));
    }

    Ok(PreparedKeyMaterial {
        private_key_path: priv_path,
        public_key_path: Some(pub_path),
        public_key_line: pub_line,
        fingerprint,
        generated: true,
    })
}

/// Load and validate a user-selected existing local private key and derive its OpenSSH public key.
pub fn load_existing_keypair(
    raw_path: &str,
    passphrase: Option<&str>,
    anon_id: &str,
) -> Result<PreparedKeyMaterial, String> {
    let resolved = ssh_client::resolve_private_key_path(raw_path);
    let meta = fs::metadata(&resolved)
        .map_err(|_| format!("找不到指定的本地私钥文件：{}", resolved.display()))?;
    if !meta.is_file() {
        return Err(format!("指定路径不是有效文件：{}", resolved.display()));
    }
    if meta.len() > MAX_PRIVATE_KEY_BYTES {
        return Err("所选文件体积超过 256 KB，不是有效的 SSH 私钥文件".to_string());
    }

    let raw_bytes =
        fs::read(&resolved).map_err(|e| format!("读取本地私钥文件失败：{e}"))?;
    let head = String::from_utf8_lossy(&raw_bytes[..raw_bytes.len().min(128)]);
    if head.trim_start().starts_with("PuTTY-User-Key-File-") {
        return Err(
            "检测到 PuTTY (.ppk) 格式私钥，当前面板仅支持 OpenSSH 格式私钥。建议直接使用「自动生成独立 Ed25519 密钥」，或先通过 PuTTYgen 导出 OpenSSH 格式私钥。"
                .to_string(),
        );
    }

    let clean_pw = passphrase.filter(|s| !s.is_empty());
    let keypair = russh_keys::load_secret_key(&resolved, clean_pw).map_err(|e| {
        format!(
            "加载所选私钥失败（请确认是 OpenSSH 格式私钥，若有口令请填写正确口令）：{e}"
        )
    })?;
    let pubkey = keypair
        .clone_public_key()
        .map_err(|e| format!("从私钥推导公钥失败：{e}"))?;
    let fingerprint = format!("SHA256:{}", pubkey.fingerprint());
    let comment = format!("vps-advisor-{}", anon_id.to_ascii_lowercase());
    let pub_line = validate_public_key_line(&format_authorized_key_line(&pubkey, &comment))?;

    Ok(PreparedKeyMaterial {
        private_key_path: resolved,
        public_key_path: None,
        public_key_line: pub_line,
        fingerprint,
        generated: false,
    })
}

/// Sanitize a private key filename hint from an encrypted backup to a strictly safe single-segment basename.
pub fn sanitize_key_filename(raw_hint: Option<&str>, anon_id: &str) -> String {
    let extracted = raw_hint
        .and_then(|s| Path::new(s).file_name())
        .and_then(|n| n.to_str())
        .unwrap_or("");
    let cleaned: String = extracted
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        .take(64)
        .collect();
    let trimmed = cleaned.trim_start_matches('.').trim_end_matches('.');
    if !trimmed.is_empty() && !trimmed.contains("..") {
        return trimmed.to_string();
    }
    let safe_anon: String = anon_id
        .to_ascii_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_')
        .collect();
    format!(
        "{}_restored_ed25519",
        if safe_anon.is_empty() { "vps" } else { &safe_anon }
    )
}

fn looks_like_pem_private_key(pem: &str) -> bool {
    let trimmed = pem.trim();
    trimmed.contains("-----BEGIN ")
        && trimmed.contains("PRIVATE KEY-----")
        && trimmed.contains("-----END ")
}

/// Read an existing local private key (and optional sibling `.pub` file) so it can be packed
/// inside an Argon2id + AES-256-GCM encrypted `.vpsbak` backup.
pub fn read_private_key_for_backup(raw_path: &str) -> Option<BundledKeyBackup> {
    let resolved = ssh_client::resolve_private_key_path(raw_path);
    let meta = fs::metadata(&resolved).ok()?;
    if !meta.is_file() || meta.len() == 0 || meta.len() > MAX_PRIVATE_KEY_BYTES {
        return None;
    }
    let pem = fs::read_to_string(&resolved).ok()?;
    if !looks_like_pem_private_key(&pem) {
        return None;
    }
    let filename = sanitize_key_filename(
        resolved.file_name().and_then(|n| n.to_str()),
        "vps",
    );

    let mut pub_os = resolved.as_os_str().to_os_string();
    pub_os.push(".pub");
    let pub_path = PathBuf::from(pub_os);
    let public_key_pem = fs::read_to_string(&pub_path)
        .ok()
        .and_then(|s| validate_public_key_line(&s).ok());

    Some(BundledKeyBackup {
        filename,
        private_key_pem: pem,
        public_key_pem,
    })
}

/// Restore a bundled SSH private key from a decrypted `.vpsbak` backup into `key_dir`
/// with strict file permissions and collision-safe naming (reuses existing file if identical).
pub fn restore_private_key_from_backup(
    key_dir: &Path,
    filename_hint: Option<&str>,
    anon_id: &str,
    private_key_pem: &str,
    public_key_pem: Option<&str>,
    passphrase: Option<&str>,
) -> Result<PathBuf, String> {
    if private_key_pem.trim().is_empty()
        || (private_key_pem.len() as u64) > MAX_PRIVATE_KEY_BYTES
        || !looks_like_pem_private_key(private_key_pem)
    {
        return Err("备份中附带的 SSH 私钥格式无效或体积异常".to_string());
    }

    // Validate key decodes cleanly when unencrypted or when passphrase is supplied
    let clean_pw = passphrase.filter(|s| !s.is_empty());
    match russh_keys::decode_secret_key(private_key_pem, clean_pw) {
        Ok(_) => {}
        Err(russh_keys::Error::KeyIsEncrypted) if clean_pw.is_none() => {
            // Encrypted key whose passphrase wasn't saved: still allow restoring file safely
        }
        Err(e) => {
            return Err(format!("备份中的 SSH 私钥校验失败：{e}"));
        }
    }

    fs::create_dir_all(key_dir).map_err(|e| format!("创建本地密钥目录失败：{e}"))?;

    let base_name = sanitize_key_filename(filename_hint, anon_id);
    let candidate = key_dir.join(&base_name);

    let target_path = if candidate.is_file() {
        let existing = fs::read(&candidate).unwrap_or_default();
        if existing == private_key_pem.as_bytes() {
            // Identical key already present on disk: reuse without creating duplicate files
            if let Some(pub_raw) = public_key_pem {
                if let Ok(valid_pub) = validate_public_key_line(pub_raw) {
                    let mut pub_os = candidate.as_os_str().to_os_string();
                    pub_os.push(".pub");
                    let pub_path = PathBuf::from(pub_os);
                    if !pub_path.exists() {
                        let _ = fs::write(&pub_path, format!("{valid_pub}\n"));
                    }
                }
            }
            return Ok(candidate);
        }
        // Different key already occupies that filename: pick a unique name so we never clobber it
        let suffix = random_hex_suffix(4);
        key_dir.join(format!("{base_name}_restored_{suffix}"))
    } else {
        candidate
    };

    write_private_key_secure(&target_path, private_key_pem.as_bytes())?;

    if let Some(pub_raw) = public_key_pem {
        if let Ok(valid_pub) = validate_public_key_line(pub_raw) {
            let mut pub_os = target_path.as_os_str().to_os_string();
            pub_os.push(".pub");
            let _ = fs::write(PathBuf::from(pub_os), format!("{valid_pub}\n"));
        }
    }

    Ok(target_path)
}

/// Clean up newly generated key files if remote deployment or verification fails.
pub fn cleanup_generated_key(material: &PreparedKeyMaterial) {
    if material.generated {
        let _ = fs::remove_file(&material.private_key_path);
        if let Some(pub_p) = &material.public_key_path {
            let _ = fs::remove_file(pub_p);
        }
    }
}

/// Build an injection-safe POSIX shell script that installs `public_key_line` into
/// `~/.ssh/authorized_keys` (idempotent, strict `0700`/`0600` perms, SELinux `restorecon`),
/// checks `$HOME` StrictModes writability, and reports current effective `PasswordAuthentication`.
pub fn build_deploy_public_key_script(public_key_line: &str) -> Result<String, String> {
    let valid_line = validate_public_key_line(public_key_line)?;
    let key_b64 = B64.encode(valid_line.as_bytes());
    let key_blob = valid_line
        .split_whitespace()
        .nth(1)
        .ok_or_else(|| "公钥缺少密钥体".to_string())?;
    let blob_b64 = B64.encode(key_blob.as_bytes());

    Ok(format!(
        r#"sh -c '
set -e
PUB_LINE=$(printf "%s" "{key_b64}" | base64 -d)
KEY_BLOB=$(printf "%s" "{blob_b64}" | base64 -d)

HOME_DIR="$HOME"
if [ -z "$HOME_DIR" ] || [ ! -d "$HOME_DIR" ]; then
  HOME_DIR=$(eval echo "~$(id -un)" 2>/dev/null || echo "/root")
fi

HOME_WRITABLE=0
HOME_PERM=$(ls -ld "$HOME_DIR" 2>/dev/null | awk "{{print \$1}}" || true)
case "$HOME_PERM" in
  ?????w*|????????w*) HOME_WRITABLE=1 ;;
esac
echo "HOME_WRITABLE=$HOME_WRITABLE"

SSH_DIR="$HOME_DIR/.ssh"
AUTH_FILE="$SSH_DIR/authorized_keys"

umask 077
mkdir -p "$SSH_DIR"
chmod 700 "$SSH_DIR"
touch "$AUTH_FILE"
chmod 600 "$AUTH_FILE"

if grep -Fq -- "$KEY_BLOB" "$AUTH_FILE" 2>/dev/null; then
  echo "KEY_DEPLOY=already_present"
else
  if [ -s "$AUTH_FILE" ] && [ "$(tail -c 1 "$AUTH_FILE" | wc -l)" -eq 0 ]; then
    printf "\n" >> "$AUTH_FILE"
  fi
  printf "%s\n" "$PUB_LINE" >> "$AUTH_FILE"
  echo "KEY_DEPLOY=added"
fi

chmod 700 "$SSH_DIR"
chmod 600 "$AUTH_FILE"
if command -v restorecon >/dev/null 2>&1; then
  restorecon -R "$SSH_DIR" 2>/dev/null || true
fi

SSHD_BIN=$(command -v sshd 2>/dev/null || echo "/usr/sbin/sshd")
SSHD_T=""
if [ -x "$SSHD_BIN" ]; then
  if [ "$(id -u)" -eq 0 ]; then
    SSHD_T=$("$SSHD_BIN" -T -C "user=$(id -un),host=localhost,addr=127.0.0.1" 2>/dev/null || "$SSHD_BIN" -T 2>/dev/null || true)
  elif command -v sudo >/dev/null 2>&1 && sudo -n true 2>/dev/null; then
    SSHD_T=$(sudo -n "$SSHD_BIN" -T -C "user=$(id -un),host=localhost,addr=127.0.0.1" 2>/dev/null || sudo -n "$SSHD_BIN" -T 2>/dev/null || true)
  fi
fi
PW_AUTH=""
if [ -n "$SSHD_T" ]; then
  PW_AUTH=$(printf "%s\n" "$SSHD_T" | awk "/^passwordauthentication / {{print \$2; exit}}" || true)
fi
if [ -z "$PW_AUTH" ] && [ -r /etc/ssh/sshd_config ]; then
  PW_AUTH=$(awk "
    function scan_file(f,   line, n, arr) {{
      while ((getline line < f) > 0) {{
        sub(/#.*/, \"\", line)
        gsub(/^[[:space:]]+|[[:space:]]+$/, \"\", line)
        if (line == \"\") continue
        n = split(line, arr, /[[:space:]=]+/)
        if (tolower(arr[1]) == \"match\") break
        if (tolower(arr[1]) == \"passwordauthentication\" && n >= 2) {{ print tolower(arr[2]); close(f); exit }}
      }}
      close(f)
    }}
    {{
      sub(/#.*/, \"\")
      gsub(/^[[:space:]]+|[[:space:]]+$/, \"\")
      if (\$0 == \"\") next
      n = split(\$0, arr, /[[:space:]=]+/)
      if (tolower(arr[1]) == \"match\") exit
      if (tolower(arr[1]) == \"passwordauthentication\" && n >= 2) {{ print tolower(arr[2]); exit }}
      if (tolower(arr[1]) == \"include\" && tolower(\$0) ~ /sshd_config\.d\/\*\.conf/) {{
        cmd = \"ls -1 /etc/ssh/sshd_config.d/*.conf 2>/dev/null | LC_ALL=C sort\"
        while ((cmd | getline incf) > 0) {{ scan_file(incf) }}
        close(cmd)
      }}
    }}
  " /etc/ssh/sshd_config 2>/dev/null || true)
fi
echo "SSH_PW_AUTH=${{PW_AUTH:-unknown}}"
'"#
    ))
}

/// Deploy the public key to the remote server using the current working SSH target
/// and return the detected `PasswordAuthentication` status and `$HOME` writability flag.
pub async fn deploy_public_key_remote(
    current_target: &SshTarget,
    public_key_line: &str,
) -> Result<DeployKeyOutcome, String> {
    let script = build_deploy_public_key_script(public_key_line)?;
    let out = ssh_client::run_command(current_target, &script, 25)
        .await
        .map_err(|e| format!("连接服务器部署公钥失败：{e}"))?;

    if out.exit_code != 0 {
        let detail = if !out.stderr.trim().is_empty() {
            out.stderr.trim()
        } else {
            out.stdout.trim()
        };
        return Err(format!(
            "远端写入 ~/.ssh/authorized_keys 失败（退出码 {}）：{}",
            out.exit_code, detail
        ));
    }

    let mut pw_auth = "unknown".to_string();
    let mut home_dir_writable = false;
    for line in out.stdout.lines() {
        if let Some(val) = line.strip_prefix("SSH_PW_AUTH=") {
            pw_auth = match val.trim().to_ascii_lowercase().as_str() {
                "yes" => "yes".to_string(),
                "no" => "no".to_string(),
                _ => "unknown".to_string(),
            };
        } else if let Some(val) = line.strip_prefix("HOME_WRITABLE=") {
            home_dir_writable = val.trim() == "1";
        }
    }
    Ok(DeployKeyOutcome {
        password_auth_status: pw_auth,
        home_dir_writable,
    })
}

const DISABLE_PASSWORD_AUTH_SCRIPT: &str = r##"sh -c '
set -e
SUDO=""
if [ "$(id -u)" -ne 0 ]; then
  if command -v sudo >/dev/null 2>&1 && sudo -n true 2>/dev/null; then
    SUDO="sudo -n"
  else
    echo "VPS_ADVISOR_ERR=NO_PRIVILEGE"
    exit 42
  fi
fi

SSHD_BIN=$(command -v sshd 2>/dev/null || echo "/usr/sbin/sshd")
if [ ! -x "$SSHD_BIN" ]; then
  echo "VPS_ADVISOR_ERR=NO_SSHD"
  exit 43
fi

CUR_USER=$(id -un 2>/dev/null || echo "root")

query_sshd_t() {
  $SUDO "$SSHD_BIN" -T -C "user=${CUR_USER},host=localhost,addr=127.0.0.1" 2>/dev/null || $SUDO "$SSHD_BIN" -T 2>/dev/null || true
}

reload_sshd() {
  if command -v systemctl >/dev/null 2>&1; then
    $SUDO systemctl reload ssh 2>/dev/null && return 0
    $SUDO systemctl reload sshd 2>/dev/null && return 0
  fi
  if command -v service >/dev/null 2>&1; then
    $SUDO service ssh reload 2>/dev/null && return 0
    $SUDO service sshd reload 2>/dev/null && return 0
  fi
  if command -v rc-service >/dev/null 2>&1; then
    $SUDO rc-service sshd reload 2>/dev/null && return 0
  fi
  for pf in /run/sshd.pid /var/run/sshd.pid; do
    if [ -f "$pf" ]; then
      PID=$($SUDO cat "$pf" 2>/dev/null | head -n 1 || true)
      if [ -n "$PID" ]; then
        $SUDO kill -HUP "$PID" 2>/dev/null && return 0
      fi
    fi
  done
  return 1
}

prepend_directive_safe() {
  KEY_LINE="$1"
  TARGET_FILE="$2"
  TMP_PRE=$(mktemp /tmp/sshd_pre.vps-advisor.XXXXXX)
  {
    printf "%s\n" "$KEY_LINE"
    $SUDO cat "$TARGET_FILE"
  } > "$TMP_PRE"
  $SUDO cp "$TMP_PRE" "$TARGET_FILE"
  rm -f "$TMP_PRE"
  if ! $SUDO "$SSHD_BIN" -t 2>/dev/null; then
    $SUDO sed -i "1d" "$TARGET_FILE" || true
  fi
}

TS=$(date +%Y%m%d%H%M%S)
MAIN_CFG="/etc/ssh/sshd_config"
MAIN_BAK="${MAIN_CFG}.vps-advisor.bak.${TS}"
DROPIN_DIR="/etc/ssh/sshd_config.d"
DROPIN_FILE="${DROPIN_DIR}/000-vps-advisor-hardening.conf"
DROPIN_BAK="${DROPIN_FILE}.vps-advisor.bak.${TS}"

$SUDO cp -p "$MAIN_CFG" "$MAIN_BAK"

# Only use drop-in when Include /etc/ssh/sshd_config.d/*.conf appears before any Match
# block AND no conflicting auth directives appear above that Include line.
USE_DROPIN=0
if [ -d "$DROPIN_DIR" ]; then
  DROPIN_SAFE=$($SUDO awk "
    BEGIN { in_match = 0; seen_auth = 0; safe = 0 }
    /^[[:space:]]*#/ || /^[[:space:]]*$/ { next }
    tolower(\$0) ~ /^[[:space:]]*match[[:space:]]+/ { in_match = 1; next }
    !in_match && tolower(\$0) ~ /^[[:space:]]*(passwordauthentication|pubkeyauthentication|kbdinteractiveauthentication|challengeresponseauthentication)[[:space:]]+/ {
      seen_auth = 1
    }
    !in_match && tolower(\$0) ~ /^[[:space:]]*include[[:space:]]+.*\/etc\/ssh\/sshd_config\.d\/\*\.conf/ {
      if (!seen_auth) safe = 1
      exit
    }
    END { print safe }
  " "$MAIN_CFG" 2>/dev/null || echo 0)
  if [ "$DROPIN_SAFE" = "1" ]; then
    USE_DROPIN=1
  fi
fi

HAD_DROPIN=0
ACTIVE_CFG="$MAIN_CFG"
if [ "$USE_DROPIN" -eq 1 ]; then
  ACTIVE_CFG="$DROPIN_FILE"
  if [ -f "$DROPIN_FILE" ]; then
    HAD_DROPIN=1
    $SUDO cp -p "$DROPIN_FILE" "$DROPIN_BAK"
  fi
  printf "# Managed by VPS Upgrade Advisor (safe key-only hardening)\nPubkeyAuthentication yes\nPasswordAuthentication no\nPermitEmptyPasswords no\n" | $SUDO tee "$DROPIN_FILE" >/dev/null
  $SUDO chmod 644 "$DROPIN_FILE"
else
  TMP_CFG=$(mktemp /tmp/sshd_config.vps-advisor.XXXXXX)
  {
    echo "# Managed by VPS Upgrade Advisor (safe key-only hardening)"
    echo "PubkeyAuthentication yes"
    echo "PasswordAuthentication no"
    echo "PermitEmptyPasswords no"
    $SUDO awk "
      BEGIN { in_match = 0 }
      tolower(\$0) ~ /^[[:space:]]*match[[:space:]]+/ { in_match = 1 }
      {
        if (!in_match && tolower(\$0) ~ /^[[:space:]]*(passwordauthentication|pubkeyauthentication|permitemptypasswords|kbdinteractiveauthentication|challengeresponseauthentication)[[:space:]]+/) {
          print \"# [vps-advisor replaced] \" \$0
        } else {
          print \$0
        }
      }
    " "$MAIN_CFG"
  } > "$TMP_CFG"
  $SUDO cp "$TMP_CFG" "$MAIN_CFG"
  rm -f "$TMP_CFG"
fi

rollback_now() {
  if [ "$USE_DROPIN" -eq 1 ]; then
    if [ "$HAD_DROPIN" -eq 1 ] && [ -f "$DROPIN_BAK" ]; then
      $SUDO cp -p "$DROPIN_BAK" "$DROPIN_FILE" || true
    else
      $SUDO rm -f "$DROPIN_FILE" || true
    fi
  else
    $SUDO cp -p "$MAIN_BAK" "$MAIN_CFG" || true
  fi
}

if ! TEST_ERR=$($SUDO "$SSHD_BIN" -t 2>&1); then
  rollback_now
  echo "VPS_ADVISOR_ERR=SSHD_SYNTAX_FAILED:${TEST_ERR}"
  exit 44
fi

# Safely disable keyboard-interactive / challenge-response auth on both modern and legacy OpenSSH
SSHD_T_OUT=$(query_sshd_t)
if printf "%s\n" "$SSHD_T_OUT" | grep -qi "^kbdinteractiveauthentication yes"; then
  prepend_directive_safe "KbdInteractiveAuthentication no" "$ACTIVE_CFG"
fi
if printf "%s\n" "$SSHD_T_OUT" | grep -qi "^challengeresponseauthentication yes"; then
  prepend_directive_safe "ChallengeResponseAuthentication no" "$ACTIVE_CFG"
fi

if ! TEST_ERR=$($SUDO "$SSHD_BIN" -t 2>&1); then
  rollback_now
  echo "VPS_ADVISOR_ERR=SSHD_SYNTAX_FAILED:${TEST_ERR}"
  exit 44
fi

SSHD_T_FINAL=$(query_sshd_t)
EFF_PUB=$(printf "%s\n" "$SSHD_T_FINAL" | awk "/^pubkeyauthentication / {print \$2; exit}" || true)
EFF_PW=$(printf "%s\n" "$SSHD_T_FINAL" | awk "/^passwordauthentication / {print \$2; exit}" || true)

if [ "$EFF_PUB" = "no" ]; then
  rollback_now
  echo "VPS_ADVISOR_ERR=PUBKEY_DISABLED"
  exit 45
fi

if ! reload_sshd; then
  rollback_now
  echo "VPS_ADVISOR_ERR=RELOAD_FAILED"
  exit 46
fi

echo "HARDEN_MODE=$([ "$USE_DROPIN" -eq 1 ] && echo dropin || echo main_config)"
echo "BACKUP_MAIN=$MAIN_BAK"
echo "DROPIN_FILE=$DROPIN_FILE"
echo "DROPIN_BAK=$DROPIN_BAK"
echo "HAD_DROPIN=$HAD_DROPIN"
echo "EFF_PW=${EFF_PW:-unknown}"
'"##;

fn is_safe_sshd_backup_path(p: &str) -> bool {
    p.starts_with("/etc/ssh/")
        && !p.contains("..")
        && p.bytes()
            .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'/' | b'.' | b'-' | b'_'))
}

fn build_rollback_script(
    mode: &str,
    backup_main: &str,
    dropin_file: &str,
    dropin_bak: &str,
    had_dropin: bool,
) -> String {
    let safe_dropin = if is_safe_sshd_backup_path(dropin_file) {
        dropin_file
    } else {
        "/etc/ssh/sshd_config.d/000-vps-advisor-hardening.conf"
    };
    let restore_part = if mode == "dropin" {
        if had_dropin && is_safe_sshd_backup_path(dropin_bak) {
            format!(r#"if $SUDO cp -p "{dropin_bak}" "{safe_dropin}"; then RESTORED=1; fi"#)
        } else {
            format!(r#"if $SUDO rm -f "{safe_dropin}"; then RESTORED=1; fi"#)
        }
    } else if is_safe_sshd_backup_path(backup_main) {
        format!(r#"if $SUDO cp -p "{backup_main}" "/etc/ssh/sshd_config"; then RESTORED=1; fi"#)
    } else {
        "RESTORED=0".to_string()
    };

    format!(
        r#"sh -c '
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi
RESTORED=0
{restore_part}
RELOADED=0
if command -v systemctl >/dev/null 2>&1; then
  if $SUDO systemctl reload ssh 2>/dev/null || $SUDO systemctl reload sshd 2>/dev/null; then RELOADED=1; fi
fi
if [ "$RELOADED" -eq 0 ] && command -v service >/dev/null 2>&1; then
  if $SUDO service ssh reload 2>/dev/null || $SUDO service sshd reload 2>/dev/null; then RELOADED=1; fi
fi
if [ "$RELOADED" -eq 0 ] && command -v rc-service >/dev/null 2>&1; then
  if $SUDO rc-service sshd reload 2>/dev/null; then RELOADED=1; fi
fi
if [ "$RELOADED" -eq 0 ]; then
  for pf in /run/sshd.pid /var/run/sshd.pid; do
    if [ -f "$pf" ]; then
      PID=$($SUDO cat "$pf" 2>/dev/null | head -n 1 || true)
      if [ -n "$PID" ] && $SUDO kill -HUP "$PID" 2>/dev/null; then
        RELOADED=1
        break
      fi
    fi
  done
fi
if [ "$RESTORED" -eq 1 ] && [ "$RELOADED" -eq 1 ]; then
  echo "ROLLBACK_DONE=1"
else
  echo "ROLLBACK_DONE=0 RESTORED=$RESTORED RELOADED=$RELOADED"
fi
'"#
    )
}

/// Safely disable SSH password login with true zero-lockout guarantees:
/// 1. Pre-flight independent key-only probe BEFORE touching server config.
/// 2. Hold Control Session #1 open (with SSH keepalive & 90s timeout) while applying backup + `sshd -t` + reload.
/// 3. Verify brand-new independent Session #2 over private key (capped at 15s total) while Session #1 stays alive.
/// 4. On ANY Session #2 failure or timeout, immediately roll back over Session #1 and reload `sshd`.
pub async fn disable_password_auth_safely(
    key_target: &SshTarget,
) -> Result<DisablePasswordAuthOutcome, String> {
    // 1. Pre-flight: prove key-only login works right now
    ssh_client::probe_connection(key_target)
        .await
        .map_err(|e| {
            format!("关闭密码前的私钥预检失败，已中止操作（未改动任何服务器配置）：{e}")
        })?;

    // 2. Open hold-open Control Session #1
    let ctrl = ssh_client::open_session(key_target)
        .await
        .map_err(|e| format!("建立控制会话失败，未改动任何服务器配置：{e}"))?;

    let apply_res = ctrl.exec(DISABLE_PASSWORD_AUTH_SCRIPT, 30).await;
    let out = match apply_res {
        Ok(o) => o,
        Err(e) => {
            ctrl.close().await;
            return Err(format!("执行 SSH 安全配置脚本异常：{e}"));
        }
    };

    if out.exit_code != 0 {
        ctrl.close().await;
        for line in out.stdout.lines() {
            if let Some(code) = line.strip_prefix("VPS_ADVISOR_ERR=") {
                if code == "NO_PRIVILEGE" {
                    return Err("当前 SSH 登录用户不是 root 且未配置免密 sudo，无法自动修改 /etc/ssh/sshd_config（私钥登录已生效，如需关闭密码请使用 root 账号操作）".to_string());
                }
                if code == "NO_SSHD" {
                    return Err("服务器未找到 sshd 可执行文件，已安全中止，未修改配置".to_string());
                }
                if let Some(detail) = code.strip_prefix("SSHD_SYNTAX_FAILED:") {
                    return Err(format!("sshd -t 语法预检未通过，已自动还原备份（未重启 SSH）：{detail}"));
                }
                if code == "PUBKEY_DISABLED" {
                    return Err("检测到服务器配置禁用了公钥认证，为防锁机已自动还原备份".to_string());
                }
                if code == "RELOAD_FAILED" {
                    return Err("未能平滑重载 sshd 服务，已自动还原原配置文件".to_string());
                }
            }
        }
        let detail = if !out.stderr.trim().is_empty() {
            out.stderr.trim()
        } else {
            out.stdout.trim()
        };
        return Err(format!("修改 SSH 配置失败（退出码 {}）：{}", out.exit_code, detail));
    }

    let mut mode = "main_config".to_string();
    let mut backup_main = String::new();
    let mut dropin_file = String::new();
    let mut dropin_bak = String::new();
    let mut had_dropin = false;
    let mut eff_pw = "unknown".to_string();

    for line in out.stdout.lines() {
        if let Some(v) = line.strip_prefix("HARDEN_MODE=") {
            mode = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("BACKUP_MAIN=") {
            backup_main = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("DROPIN_FILE=") {
            dropin_file = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("DROPIN_BAK=") {
            dropin_bak = v.trim().to_string();
        } else if let Some(v) = line.strip_prefix("HAD_DROPIN=") {
            had_dropin = v.trim() == "1";
        } else if let Some(v) = line.strip_prefix("EFF_PW=") {
            eff_pw = v.trim().to_ascii_lowercase();
        }
    }

    // Brief pause for sshd SIGHUP reload to settle before Session #2 probe
    tokio::time::sleep(Duration::from_millis(600)).await;

    // 3. Independent Session #2 verification bounded to 15s total so Control Session #1
    // (90s timeout + 10s keepalive) is guaranteed alive if rollback is needed!
    let probe_res = tokio::time::timeout(
        Duration::from_secs(15),
        ssh_client::probe_connection(key_target),
    )
    .await;

    let probe_err_opt: Option<String> = match probe_res {
        Ok(Ok(())) => None,
        Ok(Err(e)) => Some(e.to_string()),
        Err(_) => Some("复测连接超过 15 秒无响应".to_string()),
    };

    if let Some(probe_err) = probe_err_opt {
        let rb_script =
            build_rollback_script(&mode, &backup_main, &dropin_file, &dropin_bak, had_dropin);
        let rb_ok = ctrl
            .exec(&rb_script, 20)
            .await
            .map(|o| o.stdout.lines().any(|l| l.trim() == "ROLLBACK_DONE=1"))
            .unwrap_or(false);
        ctrl.close().await;
        return Err(if rb_ok {
            format!("关闭密码后使用私钥新建复测连接失败（{probe_err}），已通过保持会话自动回滚原 SSH 配置并重载，服务器未被锁死！")
        } else {
            format!("关闭密码后私钥新建复测连接失败（{probe_err}），且自动回滚异常，请通过云厂商 VNC 检查备份文件 {backup_main}")
        });
    }

    ctrl.close().await;

    let msg = if eff_pw == "no" {
        format!(
            "已安全关闭 SSH 密码登录，并通过独立新会话复测私钥登录成功（原配置已备份至 {}）",
            if backup_main.is_empty() {
                "/etc/ssh/sshd_config.vps-advisor.bak"
            } else {
                &backup_main
            }
        )
    } else {
        format!(
            "已写入禁用密码登录规则并复测私钥连通成功，但检测到 sshd -T 仍报告 PasswordAuthentication={}（可能存在更高优先级的云商配置文件覆盖），请检查 /etc/ssh/sshd_config.d/",
            eff_pw
        )
    };

    Ok(DisablePasswordAuthOutcome {
        effective_password_auth: eff_pw,
        backup_path: if backup_main.is_empty() {
            None
        } else {
            Some(backup_main)
        },
        config_mode: mode,
        message: msg,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn generates_ed25519_keypair_with_and_without_passphrase_and_loads_via_russh_keys() {
        let dir = tempfile::tempdir().unwrap();

        // 1. Unencrypted Ed25519 key (beginner default)
        let plain = generate_ed25519_keypair(dir.path(), "VPS_01", None).unwrap();
        assert!(plain.generated);
        assert!(plain.private_key_path.is_file());
        assert!(plain.public_key_path.as_ref().unwrap().is_file());
        assert!(plain.public_key_line.starts_with("ssh-ed25519 "));
        assert!(plain.fingerprint.starts_with("SHA256:"));

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mode = fs::metadata(&plain.private_key_path)
                .unwrap()
                .permissions()
                .mode()
                & 0o777;
            assert_eq!(mode, 0o600);
        }

        // Reload as existing key without passphrase -> must produce identical fingerprint & key blob
        let reloaded = load_existing_keypair(
            &plain.private_key_path.to_string_lossy(),
            None,
            "VPS_01",
        )
        .unwrap();
        assert!(!reloaded.generated);
        assert_eq!(reloaded.fingerprint, plain.fingerprint);
        assert_eq!(
            reloaded.public_key_line.split_whitespace().nth(1),
            plain.public_key_line.split_whitespace().nth(1)
        );

        // 2. Passphrase-protected Ed25519 key
        let enc = generate_ed25519_keypair(dir.path(), "VPS_02", Some("KeyPass#2026")).unwrap();
        assert!(load_existing_keypair(&enc.private_key_path.to_string_lossy(), None, "VPS_02").is_err());
        assert!(load_existing_keypair(
            &enc.private_key_path.to_string_lossy(),
            Some("WrongPass"),
            "VPS_02"
        )
        .is_err());
        let ok = load_existing_keypair(
            &enc.private_key_path.to_string_lossy(),
            Some("KeyPass#2026"),
            "VPS_02",
        )
        .unwrap();
        assert_eq!(ok.fingerprint, enc.fingerprint);

        // 3. Cleanup removes generated key files cleanly
        cleanup_generated_key(&plain);
        assert!(!plain.private_key_path.exists());
        assert!(!plain.public_key_path.as_ref().unwrap().exists());
    }

    #[test]
    fn rejects_putty_ppk_and_oversized_private_key_files() {
        let dir = tempfile::tempdir().unwrap();
        let ppk = dir.path().join("demo.ppk");
        fs::write(&ppk, "PuTTY-User-Key-File-3: ssh-ed25519\nEncryption: none\n").unwrap();
        let err = load_existing_keypair(&ppk.to_string_lossy(), None, "VPS_01").unwrap_err();
        assert!(err.contains("PuTTY"));

        let huge = dir.path().join("huge.bin");
        fs::write(&huge, vec![b'A'; (MAX_PRIVATE_KEY_BYTES as usize) + 1024]).unwrap();
        let err_huge = load_existing_keypair(&huge.to_string_lossy(), None, "VPS_01").unwrap_err();
        assert!(err_huge.contains("256 KB"));
    }

    #[test]
    fn backup_and_restore_private_keys_are_idempotent_and_collision_safe() {
        let src_dir = tempfile::tempdir().unwrap();
        let dst_dir = tempfile::tempdir().unwrap();

        let key_a = generate_ed25519_keypair(src_dir.path(), "VPS_01", Some("Pass!23")).unwrap();
        let key_b = generate_ed25519_keypair(src_dir.path(), "VPS_02", None).unwrap();

        let bundled_a = read_private_key_for_backup(&key_a.private_key_path.to_string_lossy()).unwrap();
        let bundled_b = read_private_key_for_backup(&key_b.private_key_path.to_string_lossy()).unwrap();
        assert!(bundled_a.public_key_pem.is_some());

        // Restore into a brand-new directory with a malicious traversal hint -> sanitized safely inside dst_dir
        let restored_1 = restore_private_key_from_backup(
            dst_dir.path(),
            Some("../../evil/my_vps_key"),
            "VPS_01",
            &bundled_a.private_key_pem,
            bundled_a.public_key_pem.as_deref(),
            Some("Pass!23"),
        )
        .unwrap();
        assert_eq!(restored_1.parent().unwrap(), dst_dir.path());
        assert_eq!(restored_1.file_name().unwrap(), "my_vps_key");

        // Re-restoring the EXACT same key reuses the same path without duplicating
        let restored_same = restore_private_key_from_backup(
            dst_dir.path(),
            Some("my_vps_key"),
            "VPS_01",
            &bundled_a.private_key_pem,
            bundled_a.public_key_pem.as_deref(),
            Some("Pass!23"),
        )
        .unwrap();
        assert_eq!(restored_same, restored_1);

        // Restoring a DIFFERENT key with the same filename hint writes to a unique path instead of clobbering
        let restored_diff = restore_private_key_from_backup(
            dst_dir.path(),
            Some("my_vps_key"),
            "VPS_02",
            &bundled_b.private_key_pem,
            bundled_b.public_key_pem.as_deref(),
            None,
        )
        .unwrap();
        assert_ne!(restored_diff, restored_1);
        assert!(restored_diff.is_file());
        assert_eq!(fs::read(&restored_1).unwrap(), bundled_a.private_key_pem.as_bytes());
        assert_eq!(fs::read(&restored_diff).unwrap(), bundled_b.private_key_pem.as_bytes());
    }

    #[test]
    fn rejects_malformed_or_injected_public_key_lines() {
        assert!(validate_public_key_line("ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIMockKeyBlob12345678901234567890 user@host").is_ok());
        assert!(validate_public_key_line("ssh-ed25519 AAAA\nrm -rf /").is_err());
        assert!(validate_public_key_line("ssh-unknown AAAAC3NzaC1lZDI1NTE5AAAAIMockKeyBlob12345678901234567890").is_err());
        assert!(validate_public_key_line("ssh-ed25519 short").is_err());
    }

    #[test]
    fn deploy_script_encodes_public_key_via_base64_without_shell_injection() {
        let dir = tempfile::tempdir().unwrap();
        let mat = generate_ed25519_keypair(dir.path(), "VPS_09", None).unwrap();
        let script = build_deploy_public_key_script(&mat.public_key_line).unwrap();
        assert!(script.contains("base64 -d"));
        assert!(script.contains("chmod 700"));
        assert!(script.contains("chmod 600"));
        assert!(script.contains("restorecon"));
        assert!(script.contains("HOME_WRITABLE="));
    }

    #[test]
    fn all_remote_shell_scripts_have_no_nested_single_quotes_and_pass_sh_syntax_check() {
        let dir = tempfile::tempdir().unwrap();
        let mat = generate_ed25519_keypair(dir.path(), "VPS_10", None).unwrap();
        let deploy = build_deploy_public_key_script(&mat.public_key_line).unwrap();
        let rb_dropin_new = build_rollback_script(
            "dropin",
            "/etc/ssh/sshd_config.vps-advisor.bak.20261226000000",
            "/etc/ssh/sshd_config.d/000-vps-advisor-hardening.conf",
            "",
            false,
        );
        let rb_dropin_old = build_rollback_script(
            "dropin",
            "/etc/ssh/sshd_config.vps-advisor.bak.20261226000000",
            "/etc/ssh/sshd_config.d/000-vps-advisor-hardening.conf",
            "/etc/ssh/sshd_config.d/000-vps-advisor-hardening.conf.vps-advisor.bak.20261226000000",
            true,
        );
        let rb_main = build_rollback_script(
            "main_config",
            "/etc/ssh/sshd_config.vps-advisor.bak.20261226000000",
            "",
            "",
            false,
        );

        let scripts = [
            ("deploy", deploy.as_str()),
            ("disable_pw", DISABLE_PASSWORD_AUTH_SCRIPT),
            ("rb_dropin_new", rb_dropin_new.as_str()),
            ("rb_dropin_old", rb_dropin_old.as_str()),
            ("rb_main", rb_main.as_str()),
        ];

        for (name, full_cmd) in scripts {
            let trimmed = full_cmd.trim();
            assert!(
                trimmed.starts_with("sh -c '") && trimmed.ends_with('\''),
                "{name} must be wrapped in sh -c '...'"
            );
            let inner = &trimmed["sh -c '".len()..trimmed.len() - 1];
            assert!(
                !inner.contains('\''),
                "{name} must NOT contain unescaped inner single quotes"
            );

            #[cfg(unix)]
            {
                let out_outer = std::process::Command::new("sh")
                    .arg("-n")
                    .arg("-c")
                    .arg(trimmed)
                    .output()
                    .unwrap();
                assert!(
                    out_outer.status.success(),
                    "{name} outer sh -n failed: {}",
                    String::from_utf8_lossy(&out_outer.stderr)
                );

                let out_inner = std::process::Command::new("sh")
                    .arg("-n")
                    .arg("-c")
                    .arg(inner)
                    .output()
                    .unwrap();
                assert!(
                    out_inner.status.success(),
                    "{name} inner sh -n failed: {}",
                    String::from_utf8_lossy(&out_inner.stderr)
                );
            }
        }

        // Verify rollback refuses dangerous/injected paths and checks RESTORED & RELOADED
        let rb_injected = build_rollback_script(
            "main_config",
            "/etc/ssh/sshd_config; rm -rf /",
            "/tmp/evil",
            "/etc/ssh/../passwd",
            true,
        );
        assert!(!rb_injected.contains("rm -rf /"));
        assert!(!rb_injected.contains("/tmp/evil"));
        assert!(!rb_injected.contains("passwd"));
        assert!(rb_injected.contains("RESTORED=0"));
        assert!(rb_injected.contains("if [ \"$RESTORED\" -eq 1 ] && [ \"$RELOADED\" -eq 1 ]"));
    }
}
