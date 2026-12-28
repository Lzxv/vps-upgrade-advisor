use crate::sanitizer::RawServerMetrics;
use async_trait::async_trait;
use russh::client;
use russh::ChannelMsg;
use russh_keys::key::PublicKey;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use thiserror::Error;

#[derive(Debug, Clone)]
pub enum SshAuth {
    Password(String),
    PrivateKey {
        path: String,
        passphrase: Option<String>,
    },
}

#[derive(Debug, Clone)]
pub struct SshTarget {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub auth: SshAuth,
    pub expected_fingerprint: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommandOutput {
    pub exit_code: i32,
    pub stdout: String,
    pub stderr: String,
}

#[derive(Debug, Error)]
pub enum SshError {
    #[error("端口不通或连接超时: {0}")]
    PortUnreachable(String),
    #[error("密码或密钥认证失败")]
    AuthFailed,
    #[error("该服务器导入后尚未配置登录凭据，请先点击「编辑」补充密码或私钥路径")]
    MissingCredentials,
    #[error("首次连接需确认主机指纹")]
    NeedsFingerprintConfirmation { fingerprint: String },
    #[error("主机指纹已变更，已阻断连接！预期: {expected}，实际: {actual}")]
    FingerprintChanged { expected: String, actual: String },
    #[error("私钥加载失败: {0}")]
    KeyLoadFailed(String),
    #[error("SSH 执行错误: {0}")]
    ExecutionFailed(String),
}

#[derive(Debug, Clone)]
enum FingerprintOutcome {
    Matched,
    NeedsConfirmation(String),
    Mismatch { expected: String, actual: String },
}

struct TofuHandler {
    expected_fingerprint: Option<String>,
    outcome: Arc<Mutex<Option<FingerprintOutcome>>>,
}

#[async_trait]
impl client::Handler for TofuHandler {
    type Error = russh::Error;

    async fn check_server_key(
        &mut self,
        server_public_key: &PublicKey,
    ) -> Result<bool, Self::Error> {
        let actual = format!("SHA256:{}", server_public_key.fingerprint());
        let mut guard = self.outcome.lock().unwrap_or_else(|e| e.into_inner());
        match &self.expected_fingerprint {
            None => {
                *guard = Some(FingerprintOutcome::NeedsConfirmation(actual));
                Ok(false)
            }
            Some(expected) if expected == &actual => {
                *guard = Some(FingerprintOutcome::Matched);
                Ok(true)
            }
            Some(expected) => {
                *guard = Some(FingerprintOutcome::Mismatch {
                    expected: expected.clone(),
                    actual,
                });
                Ok(false)
            }
        }
    }
}

async fn connect_and_auth(
    target: &SshTarget,
) -> Result<client::Handle<TofuHandler>, SshError> {
    let config = Arc::new(client::Config {
        inactivity_timeout: Some(Duration::from_secs(90)),
        keepalive_interval: Some(Duration::from_secs(10)),
        keepalive_max: 3,
        ..Default::default()
    });
    let outcome = Arc::new(Mutex::new(None));
    let handler = TofuHandler {
        expected_fingerprint: target.expected_fingerprint.clone(),
        outcome: outcome.clone(),
    };

    let connect_res = tokio::time::timeout(
        Duration::from_secs(10),
        client::connect(config, (target.host.as_str(), target.port), handler),
    )
    .await;

    let mut session = match connect_res {
        Err(_) => {
            return Err(SshError::PortUnreachable(
                "连接超时（10秒内未响应）".to_string(),
            ))
        }
        Ok(Err(e)) => {
            if let Some(fp_state) = outcome.lock().unwrap_or_else(|e| e.into_inner()).clone() {
                match fp_state {
                    FingerprintOutcome::NeedsConfirmation(fp) => {
                        return Err(SshError::NeedsFingerprintConfirmation { fingerprint: fp });
                    }
                    FingerprintOutcome::Mismatch { expected, actual } => {
                        return Err(SshError::FingerprintChanged { expected, actual });
                    }
                    FingerprintOutcome::Matched => {}
                }
            }
            return Err(SshError::PortUnreachable(e.to_string()));
        }
        Ok(Ok(s)) => s,
    };

    let auth_ok = match &target.auth {
        SshAuth::Password(pw) => {
            if pw.is_empty() {
                return Err(SshError::MissingCredentials);
            }
            tokio::time::timeout(
                Duration::from_secs(15),
                session.authenticate_password(&target.username, pw),
            )
            .await
            .map_err(|_| SshError::ExecutionFailed("SSH 密码认证超过 15 秒超时".to_string()))?
            .map_err(|e| SshError::ExecutionFailed(e.to_string()))?
        }
        SshAuth::PrivateKey { path, passphrase } => {
            let resolved = resolve_private_key_path(path);
            let key = russh_keys::load_secret_key(&resolved, passphrase.as_deref())
                .map_err(|e| SshError::KeyLoadFailed(format!("{} ({})", e, resolved.display())))?;
            tokio::time::timeout(
                Duration::from_secs(15),
                session.authenticate_publickey(&target.username, Arc::new(key)),
            )
            .await
            .map_err(|_| SshError::ExecutionFailed("SSH 私钥认证超过 15 秒超时".to_string()))?
            .map_err(|e| SshError::ExecutionFailed(e.to_string()))?
        }
    };

    if !auth_ok {
        return Err(SshError::AuthFailed);
    }

    Ok(session)
}

/// Automatically prepend non-interactive environment flags for Debian/Ubuntu apt/dpkg
/// commands (including preserving it across `sudo` `env_reset`) so package upgrades over
/// non-PTY SSH never hang waiting for debconf prompts.
pub fn prepare_noninteractive_command(command: &str) -> String {
    let trimmed = command.trim();
    if trimmed.contains("DEBIAN_FRONTEND") {
        return trimmed.to_string();
    }
    let lower = trimmed.to_ascii_lowercase();
    let uses_apt_or_dpkg =
        lower.contains("apt-get ") || lower.contains("apt ") || lower.contains("dpkg ");
    if !uses_apt_or_dpkg {
        return trimmed.to_string();
    }
    let mut rewritten = trimmed.to_string();
    for sub in ["apt-get ", "apt ", "dpkg "] {
        let needle = format!("sudo {sub}");
        if rewritten.contains(&needle) {
            rewritten = rewritten.replace(
                &needle,
                &format!("sudo env DEBIAN_FRONTEND=noninteractive {sub}"),
            );
        }
    }
    format!("export DEBIAN_FRONTEND=noninteractive; {rewritten}")
}

/// An authenticated, hold-open SSH control session that can execute multiple commands sequentially
/// without disconnecting (essential for zero-lockout `sshd` reload + independent second-session verification).
pub struct SshSession {
    handle: client::Handle<TofuHandler>,
}

impl SshSession {
    pub async fn exec(
        &self,
        command: &str,
        timeout_secs: u64,
    ) -> Result<CommandOutput, SshError> {
        self.exec_streaming(command, timeout_secs, |_| {}).await
    }

    pub async fn exec_streaming<F>(
        &self,
        command: &str,
        timeout_secs: u64,
        mut on_chunk: F,
    ) -> Result<CommandOutput, SshError>
    where
        F: FnMut(&str) + Send,
    {
        let mut channel = self
            .handle
            .channel_open_session()
            .await
            .map_err(|e| SshError::ExecutionFailed(e.to_string()))?;

        channel
            .exec(true, command)
            .await
            .map_err(|e| SshError::ExecutionFailed(e.to_string()))?;

        let mut stdout = Vec::new();
        let mut stderr = Vec::new();
        let mut exit_code: Option<i32> = None;
        let mut exit_signal: Option<String> = None;

        let read_future = async {
            while let Some(msg) = channel.wait().await {
                match msg {
                    ChannelMsg::Data { ref data } => {
                        stdout.extend_from_slice(data);
                        let text = String::from_utf8_lossy(data);
                        if !text.is_empty() {
                            on_chunk(&text);
                        }
                    }
                    ChannelMsg::ExtendedData { ref data, ext: 1 } => {
                        stderr.extend_from_slice(data);
                        let text = String::from_utf8_lossy(data);
                        if !text.is_empty() {
                            on_chunk(&text);
                        }
                    }
                    ChannelMsg::ExitStatus { exit_status } => {
                        exit_code = Some(exit_status as i32);
                    }
                    ChannelMsg::ExitSignal { signal_name, .. } => {
                        exit_signal = Some(format!("{signal_name:?}"));
                    }
                    _ => {}
                }
            }
        };

        tokio::time::timeout(Duration::from_secs(timeout_secs), read_future)
            .await
            .map_err(|_| SshError::ExecutionFailed(format!("命令执行超过 {} 秒超时", timeout_secs)))?;

        let Some(code) = exit_code else {
            if let Some(sig) = exit_signal {
                return Err(SshError::ExecutionFailed(format!(
                    "命令被远端信号 {sig} 异常终止（未正常退出）"
                )));
            }
            return Err(SshError::ExecutionFailed(
                "SSH 连接在命令返回退出码前异常断开（如执行了重启、网络波动或进程被终止），请重新巡检确认状态"
                    .to_string(),
            ));
        };

        Ok(CommandOutput {
            exit_code: code,
            stdout: String::from_utf8_lossy(&stdout).to_string(),
            stderr: String::from_utf8_lossy(&stderr).to_string(),
        })
    }

    pub async fn close(self) {
        let _ = self
            .handle
            .disconnect(russh::Disconnect::ByApplication, "", "en")
            .await;
    }
}

pub async fn open_session(target: &SshTarget) -> Result<SshSession, SshError> {
    let handle = connect_and_auth(target).await?;
    Ok(SshSession { handle })
}

pub async fn run_command(
    target: &SshTarget,
    command: &str,
    timeout_secs: u64,
) -> Result<CommandOutput, SshError> {
    run_command_streaming(target, command, timeout_secs, |_| {}).await
}

pub async fn run_command_streaming<F>(
    target: &SshTarget,
    command: &str,
    timeout_secs: u64,
    on_chunk: F,
) -> Result<CommandOutput, SshError>
where
    F: FnMut(&str) + Send,
{
    let session = open_session(target).await?;
    let res = session.exec_streaming(command, timeout_secs, on_chunk).await;
    session.close().await;
    res
}

/// Read-only probe to verify connectivity, fingerprint, and credentials.
pub async fn probe_connection(target: &SshTarget) -> Result<(), SshError> {
    let out = run_command(target, "echo probe_ok", 10).await?;
    if out.exit_code == 0 && out.stdout.contains("probe_ok") {
        Ok(())
    } else {
        Err(SshError::ExecutionFailed("只读探活未返回预期结果".into()))
    }
}

/// Multi-distro read-only inspection script:
/// Supports Debian/Ubuntu (apt), RHEL/Rocky/AlmaLinux/CentOS/Fedora (dnf/yum), and Alpine (apk),
/// plus read-only security baseline checks (firewall, fail2ban, SSH auth policy, public listening ports).
const MULTI_DISTRO_INSPECT_SCRIPT: &str = r#"sh -c '
. /etc/os-release 2>/dev/null || true
echo "OS_ID=${ID:-unknown}"
echo "OS_VERSION_ID=${VERSION_ID:-unknown}"
echo "OS_PRETTY_NAME=${PRETTY_NAME:-Linux}"
echo "KERNEL=$(uname -r)"

# Package manager & update counts
PKG="unknown"
UPG=0
SEC=0
REBOOT=0

if command -v apt >/dev/null 2>&1; then
  PKG="apt"
  UPG=$(apt list --upgradable 2>/dev/null | grep -c "/" || true)
  SEC=$(apt list --upgradable 2>/dev/null | grep -i "security" | wc -l | tr -d " ")
  if [ -f /var/run/reboot-required ]; then REBOOT=1; fi
elif command -v dnf >/dev/null 2>&1; then
  PKG="dnf"
  UPG=$(dnf -q check-update 2>/dev/null | awk "NF==3 && \$1 ~ /\./ {c++} END {print c+0}")
  SEC=$(dnf -q updateinfo list security --available 2>/dev/null | awk "NF>=3 {c++} END {print c+0}")
  if command -v needs-restarting >/dev/null 2>&1; then
    needs-restarting -r >/dev/null 2>&1 || REBOOT=1
  fi
elif command -v yum >/dev/null 2>&1; then
  PKG="yum"
  UPG=$(yum -q check-update 2>/dev/null | awk "NF==3 && \$1 ~ /\./ {c++} END {print c+0}")
  SEC=$(yum -q updateinfo list security 2>/dev/null | grep -c "/" || true)
  if command -v needs-restarting >/dev/null 2>&1; then
    needs-restarting -r >/dev/null 2>&1 || REBOOT=1
  fi
elif command -v apk >/dev/null 2>&1; then
  PKG="apk"
  UPG=$(apk version -l "<" 2>/dev/null | grep -c "<" || true)
  SEC=0
fi

echo "PKG_MANAGER=$PKG"
echo "REBOOT=$REBOOT"
echo "UPGRADABLE=${UPG:-0}"
echo "SECURITY=${SEC:-0}"

# Disk (KB -> bytes compatible with GNU df and BusyBox df on Alpine)
DISK_KB=$(df -Pk / 2>/dev/null | awk "NR==2 {print \$4, \$5}")
echo "DISK_KB=$DISK_KB"

# Memory (MB)
MEM=$(free -m 2>/dev/null | awk "/^Mem:/ {avail=\$7; if (avail==\"\") avail=\$4; print \$2, avail}")
echo "MEM=$MEM"

# Services (systemd or OpenRC): accurately distinguish not_installed vs inactive
for svc in docker openresty nginx apache2 httpd postgresql mysql mariadb redis-server redis 1panel caddy fail2ban; do
  if command -v systemctl >/dev/null 2>&1; then
    load_st=$(systemctl show -p LoadState --value "$svc" 2>/dev/null || true)
    if [ "$load_st" = "not-found" ] || [ -z "$load_st" ]; then
      st="not_installed"
    else
      st=$(systemctl is-active "$svc" 2>/dev/null || true)
      [ -z "$st" ] && st="inactive"
    fi
  elif command -v rc-service >/dev/null 2>&1; then
    if rc-service -e "$svc" >/dev/null 2>&1; then
      rc-service "$svc" status >/dev/null 2>&1 && st="active" || st="inactive"
    else
      st="not_installed"
    fi
  else
    st="not_installed"
  fi
  echo "SVC_${svc}=${st}"
done

# Read-only security baseline (use sudo -n when non-root for accurate ufw/iptables/nft/sshd checks)
SUDO=""
CAN_PRIV=0
if [ "$(id -u)" -eq 0 ]; then
  CAN_PRIV=1
elif command -v sudo >/dev/null 2>&1 && sudo -n true 2>/dev/null; then
  SUDO="sudo -n"
  CAN_PRIV=1
fi

# Detect common VPS management panels (allowlisted IDs only, never paths/domains/ports)
PANELS=""
if [ -d /www/server/panel ] || [ -x /etc/init.d/bt ]; then
  if [ -f /www/server/panel/data/language.pl ] && grep -qi "english" /www/server/panel/data/language.pl 2>/dev/null; then
    PANELS="${PANELS}aapanel,"
  else
    PANELS="${PANELS}bt_panel,"
  fi
fi
if command -v 1panel >/dev/null 2>&1 || [ -x /usr/local/bin/1panel ] || [ -d /opt/1panel ]; then
  PANELS="${PANELS}1panel,"
fi
if [ -d /usr/local/CyberCP ]; then PANELS="${PANELS}cyberpanel,"; fi
if [ -d /etc/webmin ]; then PANELS="${PANELS}webmin,"; fi
if [ -d /usr/local/psa ]; then PANELS="${PANELS}plesk,"; fi
if [ -d /usr/local/cpanel ]; then PANELS="${PANELS}cpanel,"; fi
if [ -d /usr/local/directadmin ]; then PANELS="${PANELS}directadmin,"; fi
echo "CONTROL_PANELS=$PANELS"

# Multi-backend firewall detection: ufw -> firewalld -> nftables -> iptables
FW="not_installed"
FW_BACKEND="none"
HAS_FW_TOOL=0
if command -v ufw >/dev/null 2>&1; then
  HAS_FW_TOOL=1
  if [ "$CAN_PRIV" -eq 1 ]; then
    if $SUDO ufw status 2>/dev/null | grep -qi "Status: active"; then
      FW="active"
      FW_BACKEND="ufw"
    else
      FW="inactive"
      FW_BACKEND="ufw"
    fi
  fi
fi
if [ "$FW" != "active" ] && command -v firewall-cmd >/dev/null 2>&1; then
  HAS_FW_TOOL=1
  if $SUDO firewall-cmd --state 2>/dev/null | grep -qi "running"; then
    FW="active"
    FW_BACKEND="firewalld"
  elif [ "$FW" = "not_installed" ] && [ "$CAN_PRIV" -eq 1 ]; then
    FW="inactive"
    FW_BACKEND="firewalld"
  fi
fi
if [ "$FW" != "active" ] && command -v nft >/dev/null 2>&1; then
  HAS_FW_TOOL=1
  if [ "$CAN_PRIV" -eq 1 ]; then
    NFT_OUT=$($SUDO nft list ruleset 2>/dev/null || true)
    if printf "%s\n" "$NFT_OUT" | grep -qiE "policy[[:space:]]+(drop|reject)" || (printf "%s\n" "$NFT_OUT" | grep -qiE "hook[[:space:]]+input" && printf "%s\n" "$NFT_OUT" | grep -qiE "(^|[^a-z0-9_])(drop|reject)([^a-z0-9_]|$)"); then
      FW="active"
      FW_BACKEND="nftables"
    fi
  fi
fi
if [ "$FW" != "active" ] && command -v iptables >/dev/null 2>&1; then
  HAS_FW_TOOL=1
  if [ "$CAN_PRIV" -eq 1 ]; then
    IPT_OUT=$($SUDO iptables -S INPUT 2>/dev/null || true)
    if printf "%s\n" "$IPT_OUT" | grep -qE "^-P INPUT (DROP|REJECT)" || [ "$(printf "%s\n" "$IPT_OUT" | grep -cE "^-A INPUT ")" -ge 2 ]; then
      FW="active"
      FW_BACKEND="iptables"
    fi
  fi
fi
if [ "$FW" != "active" ] && [ "$CAN_PRIV" -eq 0 ] && [ "$HAS_FW_TOOL" -eq 1 ]; then
  FW="unknown"
  FW_BACKEND="unknown"
fi
echo "FW_STATUS=$FW"
echo "FW_BACKEND=$FW_BACKEND"

SSHD_BIN=$(command -v sshd 2>/dev/null || echo "/usr/sbin/sshd")
SSHD_T=""
if [ -x "$SSHD_BIN" ] && [ "$CAN_PRIV" -eq 1 ]; then
  SSHD_T=$($SUDO "$SSHD_BIN" -T -C "user=$(id -un),host=localhost,addr=127.0.0.1" 2>/dev/null || $SUDO "$SSHD_BIN" -T 2>/dev/null || true)
fi
SSH_PW=""
SSH_ROOT=""
if [ -n "$SSHD_T" ]; then
  SSH_PW=$(printf "%s\n" "$SSHD_T" | awk "/^passwordauthentication / {print \$2; exit}")
  SSH_ROOT=$(printf "%s\n" "$SSHD_T" | awk "/^permitrootlogin / {print \$2; exit}")
fi
# Fallback parser respecting OpenSSH first-match-wins, Key=Value syntax, & actual Include position
parse_sshd_directive() {
  TARGET_KEY="$1"
  if [ ! -r /etc/ssh/sshd_config ]; then return 0; fi
  awk -v k="$TARGET_KEY" "
    function scan_file(f,   line, n, arr) {
      while ((getline line < f) > 0) {
        sub(/#.*/, \"\", line)
        gsub(/^[[:space:]]+|[[:space:]]+$/, \"\", line)
        if (line == \"\") continue
        n = split(line, arr, /[[:space:]=]+/)
        if (tolower(arr[1]) == \"match\") break
        if (tolower(arr[1]) == k && n >= 2) { print tolower(arr[2]); close(f); exit }
      }
      close(f)
    }
    {
      sub(/#.*/, \"\")
      gsub(/^[[:space:]]+|[[:space:]]+$/, \"\")
      if (\$0 == \"\") next
      n = split(\$0, arr, /[[:space:]=]+/)
      if (tolower(arr[1]) == \"match\") exit
      if (tolower(arr[1]) == k && n >= 2) { print tolower(arr[2]); exit }
      if (tolower(arr[1]) == \"include\" && tolower(\$0) ~ /sshd_config\.d\/\*\.conf/) {
        cmd = \"ls -1 /etc/ssh/sshd_config.d/*.conf 2>/dev/null | LC_ALL=C sort\"
        while ((cmd | getline incf) > 0) {
          scan_file(incf)
        }
        close(cmd)
      }
    }
  " /etc/ssh/sshd_config 2>/dev/null || true
}
if [ -z "$SSH_PW" ]; then
  SSH_PW=$(parse_sshd_directive "passwordauthentication")
fi
if [ -z "$SSH_ROOT" ]; then
  SSH_ROOT=$(parse_sshd_directive "permitrootlogin")
fi
echo "SSH_PW_AUTH=${SSH_PW:-unknown}"
echo "SSH_ROOT_LOGIN=${SSH_ROOT:-unknown}"

# Publicly listening TCP port numbers ONLY (never any IP addresses)
PORTS=""
if command -v ss >/dev/null 2>&1; then
  PORTS=$(ss -tln 2>/dev/null | awk "NR>1 {addr=\$4; if (addr ~ /^0\.0\.0\.0:/ || addr ~ /^\*:/ || addr ~ /^\[::\]:/ || addr ~ /^:::/ ) { sub(/.*:/, \"\", addr); if (addr ~ /^[0-9]+$/) print addr }}" | sort -un | tr "\n" ",")
fi
echo "EXPOSED_PORTS=$PORTS"
'"#;

pub async fn collect_server_metrics(target: &SshTarget) -> Result<RawServerMetrics, SshError> {
    let out = run_command(target, MULTI_DISTRO_INSPECT_SCRIPT, 30).await?;
    Ok(parse_server_metrics(&out.stdout))
}

pub fn parse_server_metrics(raw_stdout: &str) -> RawServerMetrics {
    let mut os_id = "unknown".to_string();
    let mut os_version_id = "unknown".to_string();
    let mut os_pretty_name = "Linux".to_string();
    let mut pkg_manager = "unknown".to_string();
    let mut kernel_version = "unknown".to_string();
    let mut reboot_required = false;
    let mut upgradable_count: u32 = 0;
    let mut security_updates_count: u32 = 0;
    let mut disk_root_free_gb: f64 = 0.0;
    let mut disk_root_used_pct: u8 = 0;
    let mut mem_total_mb: u64 = 0;
    let mut mem_available_mb: u64 = 0;
    let mut services = BTreeMap::new();
    let mut firewall_status = "not_installed".to_string();
    let mut firewall_backend = "none".to_string();
    let mut control_panels: Vec<String> = Vec::new();
    let mut ssh_password_auth = "unknown".to_string();
    let mut ssh_root_login = "unknown".to_string();
    let mut exposed_ports: Vec<u16> = Vec::new();

    for line in raw_stdout.lines() {
        let Some((k, v)) = line.split_once('=') else {
            continue;
        };
        let v = v.trim();
        match k.trim() {
            "OS_ID" => os_id = v.to_string(),
            "OS_VERSION_ID" => os_version_id = v.to_string(),
            "OS_PRETTY_NAME" => os_pretty_name = v.to_string(),
            "PKG_MANAGER" => pkg_manager = v.to_string(),
            "KERNEL" => kernel_version = v.to_string(),
            "REBOOT" => reboot_required = v == "1",
            "UPGRADABLE" => upgradable_count = v.parse().unwrap_or(0),
            "SECURITY" => security_updates_count = v.parse().unwrap_or(0),
            "DISK_KB" => {
                let parts: Vec<&str> = v.split_whitespace().collect();
                if let Some(avail_kb) = parts.first().and_then(|s| s.parse::<f64>().ok()) {
                    disk_root_free_gb = avail_kb / (1024.0 * 1024.0);
                }
                if let Some(pct_str) = parts.get(1) {
                    disk_root_used_pct = pct_str.trim_end_matches('%').parse().unwrap_or(0);
                }
            }
            "DISK" => {
                let parts: Vec<&str> = v.split_whitespace().collect();
                if let Some(avail_bytes) = parts.first().and_then(|s| s.parse::<f64>().ok()) {
                    disk_root_free_gb = avail_bytes / (1024.0 * 1024.0 * 1024.0);
                }
                if let Some(pct_str) = parts.get(1) {
                    disk_root_used_pct = pct_str.trim_end_matches('%').parse().unwrap_or(0);
                }
            }
            "MEM" => {
                let parts: Vec<&str> = v.split_whitespace().collect();
                if let Some(total) = parts.first().and_then(|s| s.parse::<u64>().ok()) {
                    mem_total_mb = total;
                }
                if let Some(avail) = parts.get(1).and_then(|s| s.parse::<u64>().ok()) {
                    mem_available_mb = avail;
                }
            }
            "FW_STATUS" => firewall_status = v.to_string(),
            "FW_BACKEND" => firewall_backend = v.to_string(),
            "CONTROL_PANELS" => {
                for tok in v.split(',') {
                    let p = tok.trim().to_ascii_lowercase();
                    if !p.is_empty() && !control_panels.contains(&p) {
                        control_panels.push(p);
                    }
                }
            }
            "SSH_PW_AUTH" => ssh_password_auth = v.to_string(),
            "SSH_ROOT_LOGIN" => ssh_root_login = v.to_string(),
            "EXPOSED_PORTS" => {
                for tok in v.split(',') {
                    if let Ok(p) = tok.trim().parse::<u16>() {
                        if p > 0 {
                            exposed_ports.push(p);
                        }
                    }
                }
            }
            other if other.starts_with("SVC_") => {
                let svc_name = other.trim_start_matches("SVC_").to_string();
                services.insert(svc_name, v.to_string());
            }
            _ => {}
        }
    }

    let fail2ban_status = services
        .get("fail2ban")
        .cloned()
        .unwrap_or_else(|| "not_installed".to_string());

    RawServerMetrics {
        os_id,
        os_version_id,
        os_pretty_name,
        pkg_manager,
        kernel_version,
        reboot_required,
        upgradable_count,
        security_updates_count,
        disk_root_free_gb,
        disk_root_used_pct,
        mem_available_mb,
        mem_total_mb,
        services,
        firewall_status,
        firewall_backend,
        control_panels,
        fail2ban_status,
        ssh_password_auth,
        ssh_root_login,
        exposed_ports,
    }
}

/// Resolve private key paths cleanly on Windows and Linux.
/// Supports Explorer "Copy as path" quotes, `~/...`, `~\...`, and `%USERPROFILE%\...`.
pub fn resolve_private_key_path(raw: &str) -> PathBuf {
    let trimmed = raw.trim().trim_matches('"').trim_matches('\'');
    if let Some(home) = dirs::home_dir() {
        if let Some(rest) = trimmed
            .strip_prefix("~/")
            .or_else(|| trimmed.strip_prefix("~\\"))
        {
            return home.join(rest.replace('\\', "/"));
        }
        let upper = trimmed.to_ascii_uppercase();
        if upper.starts_with("%USERPROFILE%\\") || upper.starts_with("%USERPROFILE%/") {
            let rest = &trimmed["%USERPROFILE%".len() + 1..];
            return home.join(rest.replace('\\', "/"));
        }
    }
    PathBuf::from(trimmed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_windows_and_tilde_private_key_paths() {
        let home = dirs::home_dir().unwrap();
        assert_eq!(
            resolve_private_key_path(r#""~\.ssh\id_ed25519""#),
            home.join(".ssh/id_ed25519")
        );
        assert_eq!(
            resolve_private_key_path(r"%USERPROFILE%\.ssh\id_rsa"),
            home.join(".ssh/id_rsa")
        );
        assert_eq!(
            resolve_private_key_path(r#""C:\Users\demo\.ssh\id_ed25519""#),
            PathBuf::from(r"C:\Users\demo\.ssh\id_ed25519")
        );
    }

    #[test]
    fn parses_multi_distro_and_security_baseline_output() {
        let sample = r#"
OS_ID=rocky
OS_VERSION_ID=9.4
OS_PRETTY_NAME=Rocky Linux 9.4
PKG_MANAGER=dnf
KERNEL=5.14.0-427.el9.x86_64
REBOOT=1
UPGRADABLE=15
SECURITY=4
DISK_KB=10485760 62%
MEM=2048 940
SVC_docker=active
SVC_fail2ban=active
CONTROL_PANELS=bt_panel,
FW_STATUS=active
FW_BACKEND=iptables
SSH_PW_AUTH=no
SSH_ROOT_LOGIN=prohibit-password
EXPOSED_PORTS=22,80,443,
"#;
        let m = parse_server_metrics(sample);
        assert_eq!(m.os_id, "rocky");
        assert_eq!(m.pkg_manager, "dnf");
        assert!(m.reboot_required);
        assert_eq!(m.upgradable_count, 15);
        assert_eq!(m.security_updates_count, 4);
        assert!((m.disk_root_free_gb - 10.0).abs() < 0.01);
        assert_eq!(m.disk_root_used_pct, 62);
        assert_eq!(m.firewall_status, "active");
        assert_eq!(m.firewall_backend, "iptables");
        assert_eq!(m.control_panels, vec!["bt_panel"]);
        assert_eq!(m.fail2ban_status, "active");
        assert_eq!(m.ssh_password_auth, "no");
        assert_eq!(m.exposed_ports, vec![22, 80, 443]);
    }

    #[test]
    fn wraps_apt_commands_with_noninteractive_env() {
        assert_eq!(
            prepare_noninteractive_command("apt-get update && apt-get upgrade -y"),
            "export DEBIAN_FRONTEND=noninteractive; apt-get update && apt-get upgrade -y"
        );
        assert_eq!(
            prepare_noninteractive_command("sudo apt-get update && sudo apt-get upgrade -y"),
            "export DEBIAN_FRONTEND=noninteractive; sudo env DEBIAN_FRONTEND=noninteractive apt-get update && sudo env DEBIAN_FRONTEND=noninteractive apt-get upgrade -y"
        );
        assert_eq!(
            prepare_noninteractive_command("DEBIAN_FRONTEND=noninteractive apt-get upgrade -y"),
            "DEBIAN_FRONTEND=noninteractive apt-get upgrade -y"
        );
        assert_eq!(
            prepare_noninteractive_command("dnf upgrade -y"),
            "dnf upgrade -y"
        );
    }

    #[test]
    fn tuple_socket_target_supports_both_ipv4_and_ipv6() {
        use std::net::ToSocketAddrs;
        let v4: Vec<_> = ("203.0.113.10", 22u16).to_socket_addrs().unwrap().collect();
        assert_eq!(v4.len(), 1);
        assert!(v4[0].is_ipv4());

        let v6: Vec<_> = ("2001:db8::1", 22022u16).to_socket_addrs().unwrap().collect();
        assert_eq!(v6.len(), 1);
        assert!(v6[0].is_ipv6());
        assert_eq!(v6[0].port(), 22022);
    }

    #[test]
    fn multi_distro_inspect_script_passes_posix_sh_syntax_check() {
        let trimmed = MULTI_DISTRO_INSPECT_SCRIPT.trim();
        assert!(trimmed.starts_with("sh -c '") && trimmed.ends_with('\''));
        let inner = &trimmed["sh -c '".len()..trimmed.len() - 1];
        assert!(!inner.contains('\''));
        #[cfg(unix)]
        {
            let out = std::process::Command::new("sh")
                .arg("-n")
                .arg("-c")
                .arg(inner)
                .output()
                .unwrap();
            assert!(
                out.status.success(),
                "MULTI_DISTRO_INSPECT_SCRIPT sh -n failed: {}",
                String::from_utf8_lossy(&out.stderr)
            );
        }
    }
}
