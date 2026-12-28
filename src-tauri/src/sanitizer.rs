use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// Raw read-only security baseline metrics collected locally.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SecurityBaseline {
    #[serde(default)]
    pub firewall_status: String, // "active" | "inactive" | "not_installed" | "unknown"
    #[serde(default)]
    pub firewall_backend: String, // "ufw" | "firewalld" | "nftables" | "iptables" | "none" | "unknown"
    #[serde(default)]
    pub control_panels: Vec<String>, // allowlisted: "bt_panel" | "aapanel" | "1panel" | ...
    #[serde(default)]
    pub fail2ban_status: String, // "active" | "inactive" | "not_installed"
    #[serde(default)]
    pub ssh_password_auth: String, // "yes" | "no" | "unknown"
    #[serde(default)]
    pub ssh_root_login: String, // "yes" | "prohibit-password" | "no" | "unknown"
    #[serde(default)]
    pub ssh_uses_default_port: bool,
    #[serde(default)]
    pub exposed_ports: Vec<u16>,
    #[serde(default)]
    pub security_score: u8,
    #[serde(default)]
    pub security_warnings: Vec<String>,
}

/// Raw metrics collected locally via read-only SSH across Debian/Ubuntu, RHEL/Rocky/Alma/CentOS, and Alpine.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RawServerMetrics {
    pub os_id: String,
    pub os_version_id: String,
    pub os_pretty_name: String,
    #[serde(default)]
    pub pkg_manager: String, // "apt" | "dnf" | "yum" | "apk" | "unknown"
    pub kernel_version: String,
    pub reboot_required: bool,
    pub upgradable_count: u32,
    pub security_updates_count: u32,
    pub disk_root_free_gb: f64,
    pub disk_root_used_pct: u8,
    pub mem_available_mb: u64,
    pub mem_total_mb: u64,
    pub services: BTreeMap<String, String>,
    #[serde(default)]
    pub firewall_status: String,
    #[serde(default)]
    pub firewall_backend: String,
    #[serde(default)]
    pub control_panels: Vec<String>,
    #[serde(default)]
    pub fail2ban_status: String,
    #[serde(default)]
    pub ssh_password_auth: String,
    #[serde(default)]
    pub ssh_root_login: String,
    #[serde(default)]
    pub exposed_ports: Vec<u16>,
}

/// Strictly allowlisted payload permitted to leave the local machine to an LLM API.
/// NEVER contains label, host, port, username, password, fingerprint, key path, domains, asset/price/provider, or raw logs.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SanitizedPayload {
    pub anon_id: String,
    pub distro: String,
    pub distro_version: String,
    #[serde(default)]
    pub pkg_manager: String,
    pub kernel: String,
    pub reboot_required: bool,
    pub upgradable_packages: u32,
    pub security_updates: u32,
    pub disk_root_free_gb: f64,
    pub disk_root_used_pct: u8,
    pub mem_available_mb: u64,
    pub mem_total_mb: u64,
    pub key_services: BTreeMap<String, String>,
    pub local_risk_flags: Vec<String>,
    #[serde(default)]
    pub security_baseline: SecurityBaseline,
}

/// Allowed well-known service names to pass through as status summaries.
const ALLOWED_SERVICES: &[&str] = &[
    "docker",
    "openresty",
    "nginx",
    "apache2",
    "httpd",
    "postgresql",
    "mysql",
    "mariadb",
    "redis-server",
    "redis",
    "1panel",
    "caddy",
    "fail2ban",
];

const ALLOWED_CONTROL_PANELS: &[&str] = &[
    "bt_panel",
    "aapanel",
    "1panel",
    "cyberpanel",
    "webmin",
    "plesk",
    "cpanel",
    "directadmin",
];

fn normalize_service_state(raw: &str) -> String {
    match raw.trim() {
        "active" | "started" => "active".to_string(),
        "inactive" | "stopped" => "inactive".to_string(),
        "failed" | "crashed" => "failed".to_string(),
        "activating" => "activating".to_string(),
        _ => "not_installed".to_string(),
    }
}

fn normalize_yes_no(raw: &str) -> String {
    match raw.trim().to_ascii_lowercase().as_str() {
        "yes" | "true" | "on" => "yes".to_string(),
        "no" | "false" | "off" => "no".to_string(),
        "prohibit-password" | "without-password" => "prohibit-password".to_string(),
        _ => "unknown".to_string(),
    }
}

fn is_distro_eol(os_id: &str, version_id: &str) -> bool {
    let id = os_id.trim().to_ascii_lowercase();
    let v = version_id.trim();
    match id.as_str() {
        "ubuntu" => matches!(
            v,
            "16.04" | "18.04" | "20.04" | "21.04" | "21.10" | "22.10" | "23.04" | "23.10"
        ),
        "debian" => matches!(v, "8" | "9" | "10" | "11"),
        "centos" => v.starts_with('6') || v.starts_with('7') || v.starts_with('8'),
        "alpine" => {
            v.starts_with("3.14")
                || v.starts_with("3.15")
                || v.starts_with("3.16")
                || v.starts_with("3.17")
                || v.starts_with("3.18")
                || v.starts_with("3.19")
        }
        _ => false,
    }
}

fn build_security_baseline(raw: &RawServerMetrics, ssh_port_is_default: bool) -> SecurityBaseline {
    let firewall_status = match raw.firewall_status.trim() {
        "active" => "active".to_string(),
        "inactive" => "inactive".to_string(),
        "unknown" => "unknown".to_string(),
        _ => "not_installed".to_string(),
    };
    let firewall_backend = match raw.firewall_backend.trim().to_ascii_lowercase().as_str() {
        "ufw" => "ufw".to_string(),
        "firewalld" => "firewalld".to_string(),
        "nftables" => "nftables".to_string(),
        "iptables" => "iptables".to_string(),
        "none" => "none".to_string(),
        _ => "unknown".to_string(),
    };
    let mut control_panels: Vec<String> = raw
        .control_panels
        .iter()
        .map(|p| p.trim().to_ascii_lowercase())
        .filter(|p| ALLOWED_CONTROL_PANELS.contains(&p.as_str()))
        .collect();
    // Also infer 1panel if present in services map
    if let Some(st) = raw.services.get("1panel") {
        if normalize_service_state(st) != "not_installed"
            && !control_panels.iter().any(|p| p == "1panel")
        {
            control_panels.push("1panel".to_string());
        }
    }
    control_panels.sort();
    control_panels.dedup();

    let fail2ban_status = normalize_service_state(
        if !raw.fail2ban_status.is_empty() {
            &raw.fail2ban_status
        } else {
            raw.services
                .get("fail2ban")
                .map(String::as_str)
                .unwrap_or("not_installed")
        },
    );
    let ssh_password_auth = normalize_yes_no(&raw.ssh_password_auth);
    let ssh_root_login = normalize_yes_no(&raw.ssh_root_login);

    // Keep only unique well-known or bounded port numbers (never IPs)
    let mut exposed_ports: Vec<u16> = raw.exposed_ports.clone();
    exposed_ports.sort_unstable();
    exposed_ports.dedup();
    exposed_ports.truncate(20);

    let mut score: i32 = 100;
    let mut warnings = Vec::new();
    let has_panel = !control_panels.is_empty();

    if has_panel {
        warnings.push("control_panel_firewall_caution".to_string());
        if firewall_status != "active" {
            if firewall_status != "unknown" {
                score -= 5;
            }
            warnings.push("panel_managed_firewall_check".to_string());
        }
    } else if firewall_status == "unknown" {
        warnings.push("firewall_permission_unknown".to_string());
    } else if firewall_status != "active" {
        score -= 25;
        warnings.push("firewall_inactive".to_string());
    }

    if fail2ban_status != "active" {
        score -= 15;
        warnings.push("fail2ban_inactive".to_string());
    }
    if ssh_password_auth == "yes" && ssh_root_login == "yes" {
        score -= 25;
        warnings.push("ssh_root_password_enabled".to_string());
    } else if ssh_password_auth == "yes" {
        score -= 10;
        warnings.push("ssh_password_auth_enabled".to_string());
    }
    if ssh_port_is_default {
        score -= 5;
        warnings.push("ssh_default_port_22".to_string());
    }
    let sensitive_db_ports = [3306u16, 5432, 6379, 27017];
    if exposed_ports.iter().any(|p| sensitive_db_ports.contains(p)) {
        score -= 20;
        warnings.push("database_port_publicly_exposed".to_string());
    }

    SecurityBaseline {
        firewall_status,
        firewall_backend,
        control_panels,
        fail2ban_status,
        ssh_password_auth,
        ssh_root_login,
        ssh_uses_default_port: ssh_port_is_default,
        exposed_ports,
        security_score: score.clamp(0, 100) as u8,
        security_warnings: warnings,
    }
}

/// Build strictly sanitized payload from raw metrics + anonymous ID.
pub fn build_sanitized_payload(anon_id: &str, raw: &RawServerMetrics) -> SanitizedPayload {
    build_sanitized_payload_with_port_flag(anon_id, raw, false)
}

pub fn build_sanitized_payload_with_port_flag(
    anon_id: &str,
    raw: &RawServerMetrics,
    ssh_port_is_default: bool,
) -> SanitizedPayload {
    let mut local_risk_flags = Vec::new();

    if raw.disk_root_free_gb < 2.0 || raw.disk_root_used_pct >= 90 {
        local_risk_flags.push("disk_critically_low".to_string());
    } else if raw.disk_root_free_gb < 5.0 || raw.disk_root_used_pct >= 80 {
        local_risk_flags.push("disk_low".to_string());
    }

    if raw.mem_available_mb > 0 && raw.mem_available_mb < 256 {
        local_risk_flags.push("memory_critically_low".to_string());
    }

    if is_distro_eol(&raw.os_id, &raw.os_version_id) {
        local_risk_flags.push("os_eol_or_near_eol".to_string());
    }

    if raw.reboot_required {
        local_risk_flags.push("reboot_pending".to_string());
    }

    if raw.security_updates_count > 0 {
        local_risk_flags.push("has_security_updates".to_string());
    }

    let mut key_services = BTreeMap::new();
    for svc in ALLOWED_SERVICES {
        if let Some(state) = raw.services.get(*svc) {
            let normalized = normalize_service_state(state);
            if normalized != "not_installed" {
                key_services.insert((*svc).to_string(), normalized);
            }
        }
    }

    let safe_distro = match raw.os_id.trim().to_ascii_lowercase().as_str() {
        "ubuntu" => "Ubuntu".to_string(),
        "debian" => "Debian".to_string(),
        "rocky" => "Rocky Linux".to_string(),
        "almalinux" => "AlmaLinux".to_string(),
        "centos" => "CentOS".to_string(),
        "rhel" => "RHEL".to_string(),
        "fedora" => "Fedora".to_string(),
        "alpine" => "Alpine Linux".to_string(),
        other if !other.is_empty() => other.chars().take(24).collect(),
        _ => "Linux".to_string(),
    };

    let safe_pkg_manager = match raw.pkg_manager.trim().to_ascii_lowercase().as_str() {
        "apt" => "apt".to_string(),
        "dnf" => "dnf".to_string(),
        "yum" => "yum".to_string(),
        "apk" => "apk".to_string(),
        _ => match raw.os_id.trim().to_ascii_lowercase().as_str() {
            "ubuntu" | "debian" => "apt".to_string(),
            "rocky" | "almalinux" | "rhel" | "fedora" | "centos" => "dnf".to_string(),
            "alpine" => "apk".to_string(),
            _ => "unknown".to_string(),
        },
    };

    let safe_version: String = raw
        .os_version_id
        .trim()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '.')
        .take(16)
        .collect();

    let safe_kernel: String = raw
        .kernel_version
        .trim()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
        .take(40)
        .collect();

    let security_baseline = build_security_baseline(raw, ssh_port_is_default);

    SanitizedPayload {
        anon_id: anon_id.to_string(),
        distro: safe_distro,
        distro_version: safe_version,
        pkg_manager: safe_pkg_manager,
        kernel: safe_kernel,
        reboot_required: raw.reboot_required,
        upgradable_packages: raw.upgradable_count,
        security_updates: raw.security_updates_count,
        disk_root_free_gb: (raw.disk_root_free_gb * 10.0).round() / 10.0,
        disk_root_used_pct: raw.disk_root_used_pct.min(100),
        mem_available_mb: raw.mem_available_mb,
        mem_total_mb: raw.mem_total_mb,
        key_services,
        local_risk_flags,
        security_baseline,
    }
}

use regex::Regex;
use std::sync::LazyLock;

static IPV4_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"\b(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}\b",
    )
    .expect("valid IPv4 regex")
});

static IPV6_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?i)(?:\b(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}\b|\b[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,5}::[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,5}\b|\b(?:[0-9a-f]{1,4}:){1,7}:(?:\s|$|[,\];)\x22']))",
    )
    .expect("valid IPv6 regex")
});

static PEM_BLOCK_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)",
    )
    .expect("valid PEM regex")
});

static EMAIL_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b").expect("valid email regex")
});

static SECRET_KV_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?i)(password|passwd|secret|api[_-]?key|access[_-]?key|token|authorization)\s*[:=]\s*\S+",
    )
    .expect("valid secret kv regex")
});

static BEARER_OR_JWT_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?i)\bBearer\s+[A-Za-z0-9._~+/=-]{12,}|\bBasic\s+[A-Za-z0-9+/=]{8,}|\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b|\b(?:sk-|ghp_|gho_|glpat-|xox[baprs]-)[A-Za-z0-9_-]{12,}\b",
    )
    .expect("valid bearer/basic/jwt/token regex")
});

static URL_CREDS_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?i)\b((?:https?|ftp|redis|postgres(?:ql)?|mysql|mongodb(?:\+srv)?)://)[^\s:@/]+:[^\s@/]+@",
    )
    .expect("valid url creds regex")
});

static MYSQL_PASS_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r#"(?i)(\b(?:mysql|mysqldump|mariadb)\b[^\n;|&]*\s-p)(?:[^\s;|&'"]+|'[^']*'|"[^"]*")"#,
    )
    .expect("valid mysql -p regex")
});

static REDIS_AUTH_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)(\bredis-cli\b[^\n;|&]*\s(?:-a|--pass)\s+)\S+")
        .expect("valid redis-cli auth regex")
});

static CURL_USER_RE: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"(?i)(\bcurl\b[^\n;|&]*\s(?:-u|--user)\s+)\S+")
        .expect("valid curl user regex")
});

fn should_redact_forbidden_token(val: &str) -> bool {
    let char_count = val.chars().count();
    if char_count < 2 {
        return false;
    }
    if !val.is_ascii() {
        return true;
    }
    val.len() >= 3
}

/// Redact sensitive values, IPv4/IPv6 addresses, PEM private keys, emails, URL/Basic auth,
/// CLI inline secret flags (`mysql -p`, `redis-cli -a`, `curl -u`), and secret-like tokens
/// from command output before sending it to an LLM for follow-up interpretation.
pub fn sanitize_command_output(raw_output: &str, forbidden_values: &[&str]) -> String {
    let mut text: String = raw_output.chars().take(3000).collect();

    text = PEM_BLOCK_RE
        .replace_all(&text, "[PRIVATE_KEY_REDACTED]")
        .to_string();

    for raw in forbidden_values {
        let val = raw.trim();
        if should_redact_forbidden_token(val) {
            text = text.replace(val, "[REDACTED]");
        }
    }

    text = URL_CREDS_RE
        .replace_all(&text, "${1}[CRED_REDACTED]@")
        .to_string();
    text = MYSQL_PASS_RE
        .replace_all(&text, "${1}[SECRET_REDACTED]")
        .to_string();
    text = REDIS_AUTH_RE
        .replace_all(&text, "${1}[SECRET_REDACTED]")
        .to_string();
    text = CURL_USER_RE
        .replace_all(&text, "${1}[SECRET_REDACTED]")
        .to_string();
    text = IPV4_RE.replace_all(&text, "[IP_REDACTED]").to_string();
    text = IPV6_RE.replace_all(&text, "[IP_REDACTED]").to_string();
    text = EMAIL_RE.replace_all(&text, "[EMAIL_REDACTED]").to_string();
    text = BEARER_OR_JWT_RE
        .replace_all(&text, "[SECRET_REDACTED]")
        .to_string();
    text = SECRET_KV_RE
        .replace_all(&text, "$1=[SECRET_REDACTED]")
        .to_string();

    text
}

/// Runtime defense-in-depth DLP check executed right before any payload is sent to an LLM API.
/// Blocks the outbound call if any forbidden sensitive value, raw IPv4/IPv6 address, or private key block appears.
pub fn assert_no_sensitive_leak(
    payload_json: &str,
    forbidden_values: &[&str],
) -> Result<(), String> {
    if payload_json.contains("PRIVATE KEY-----") {
        return Err("安全熔断：检测到待发送载荷包含私钥片段，已阻止上传至大模型".to_string());
    }

    for raw in forbidden_values {
        let val = raw.trim();
        if should_redact_forbidden_token(val) && payload_json.contains(val) {
            return Err("安全熔断：检测到待发送载荷包含敏感字段，已阻止上传至大模型".to_string());
        }
    }

    if IPV4_RE.is_match(payload_json) {
        return Err("安全熔断：检测到待发送载荷疑似包含 IPv4 地址，已阻止上传至大模型".to_string());
    }

    if IPV6_RE.is_match(payload_json) {
        return Err("安全熔断：检测到待发送载荷疑似包含 IPv6 地址，已阻止上传至大模型".to_string());
    }

    Ok(())
}

/// Return true if a custom SSH username is distinctive enough to include in DLP redaction
/// without corrupting standard Linux command output (like `root` or `ubuntu`).
pub fn is_distinctive_username(username: &str) -> bool {
    let u = username.trim().to_ascii_lowercase();
    if u.len() < 3 {
        return false;
    }
    !matches!(
        u.as_str(),
        "root"
            | "admin"
            | "ubuntu"
            | "debian"
            | "centos"
            | "alpine"
            | "rocky"
            | "almalinux"
            | "fedora"
            | "ec2-user"
            | "user"
            | "linux"
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitized_payload_never_leaks_sensitive_fields() {
        let mut services = BTreeMap::new();
        services.insert("docker".into(), "active".into());
        services.insert("postgresql".into(), "active".into());
        services.insert("my-secret-company-app.example.com".into(), "active".into());

        let raw = RawServerMetrics {
            os_id: "ubuntu".into(),
            os_version_id: "22.04".into(),
            os_pretty_name: "Ubuntu 22.04.5 LTS".into(),
            pkg_manager: "apt".into(),
            kernel_version: "5.15.0-122-generic".into(),
            reboot_required: true,
            upgradable_count: 18,
            security_updates_count: 4,
            disk_root_free_gb: 1.4,
            disk_root_used_pct: 92,
            mem_available_mb: 512,
            mem_total_mb: 2048,
            services,
            firewall_status: "inactive".into(),
            firewall_backend: "ufw".into(),
            control_panels: vec![],
            fail2ban_status: "not_installed".into(),
            ssh_password_auth: "yes".into(),
            ssh_root_login: "yes".into(),
            exposed_ports: vec![22, 80, 443, 3306],
        };

        let sensitive_label = "日本1号-生产机";
        let sensitive_host = "203.0.113.88";
        let sensitive_port = "22022";
        let sensitive_user = "opsadmin";
        let sensitive_password = "SuperSecretPassword!99";

        let payload = build_sanitized_payload_with_port_flag("VPS_01", &raw, true);
        let json = serde_json::to_string(&payload).unwrap();

        assert!(!json.contains(sensitive_label));
        assert!(!json.contains(sensitive_host));
        assert!(!json.contains(sensitive_port));
        assert!(!json.contains(sensitive_user));
        assert!(!json.contains(sensitive_password));
        assert!(!json.contains("my-secret-company-app.example.com"));

        assert!(assert_no_sensitive_leak(
            &json,
            &[sensitive_label, sensitive_host, sensitive_user, sensitive_password]
        )
        .is_ok());

        assert_eq!(payload.anon_id, "VPS_01");
        assert!(payload.local_risk_flags.contains(&"disk_critically_low".to_string()));
        assert!(payload.local_risk_flags.contains(&"reboot_pending".to_string()));
        assert_eq!(payload.security_baseline.security_score, 10);
        assert!(payload
            .security_baseline
            .security_warnings
            .contains(&"database_port_publicly_exposed".to_string()));

        // Control-panel server (e.g. BT-Panel): must emit panel caution, allowlist panel IDs,
        // and NEVER push naive firewall_inactive telling beginners to run ufw enable!
        let mut panel_raw = raw.clone();
        panel_raw.control_panels = vec!["bt_panel".into(), "secret_custom_panel_name".into()];
        panel_raw.firewall_status = "inactive".into();
        panel_raw.firewall_backend = "none".into();
        let panel_payload = build_sanitized_payload_with_port_flag("VPS_02", &panel_raw, false);
        assert_eq!(panel_payload.security_baseline.control_panels, vec!["bt_panel"]);
        assert!(panel_payload
            .security_baseline
            .security_warnings
            .contains(&"control_panel_firewall_caution".to_string()));
        assert!(panel_payload
            .security_baseline
            .security_warnings
            .contains(&"panel_managed_firewall_check".to_string()));
        assert!(!panel_payload
            .security_baseline
            .security_warnings
            .contains(&"firewall_inactive".to_string()));
    }

    #[test]
    fn dlp_guard_blocks_leaked_ipv4_ipv6_pem_or_secret() {
        assert!(assert_no_sensitive_leak(r#"{"note":"203.0.113.10"}"#, &[]).is_err());
        assert!(assert_no_sensitive_leak(r#"{"note":"2001:db8::8a2e:370:7334"}"#, &[]).is_err());
        assert!(assert_no_sensitive_leak(
            r#"{"note":"-----BEGIN OPENSSH PRIVATE KEY-----"}"#,
            &[]
        )
        .is_err());
        assert!(assert_no_sensitive_leak(r#"{"note":"日本1号"}"#, &["日本1号"]).is_err());
        assert!(assert_no_sensitive_leak(r#"{"note":"日1"}"#, &["日1"]).is_err());
        // Timestamps and Rust/C++ namespaces must NOT trigger false-positive IPv6 blocks
        assert!(assert_no_sensitive_leak(
            r#"{"uptime":"12:34:56 up 15 days","err":"std::io::Error"}"#,
            &[]
        )
        .is_ok());
    }

    #[test]
    fn sanitizes_ipv6_emails_tokens_and_preserves_timestamps() {
        let raw = "Host 日本1号 (203.0.113.88 / 2400:8902::f03c:91ff:fe96:1234) 12:34:56 up 8 days\nuser ops_zhangsan mail admin@mycorp.example.com\nAuthorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTYifQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c\npassword=MySecret123 token: sk-abcdef1234567890\nmysqld 15.6%";
        let cleaned = sanitize_command_output(
            raw,
            &["日本1号", "203.0.113.88", "ops_zhangsan", "MySecret123"],
        );
        assert!(!cleaned.contains("日本1号"));
        assert!(!cleaned.contains("203.0.113.88"));
        assert!(!cleaned.contains("2400:8902::f03c:91ff:fe96:1234"));
        assert!(!cleaned.contains("ops_zhangsan"));
        assert!(!cleaned.contains("admin@mycorp.example.com"));
        assert!(!cleaned.contains("MySecret123"));
        assert!(!cleaned.contains("sk-abcdef1234567890"));
        assert!(!cleaned.contains("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"));
        // Normal operational metrics & HH:MM:SS timestamps remain intact
        assert!(cleaned.contains("12:34:56 up 8 days"));
        assert!(cleaned.contains("mysqld 15.6%"));
        assert!(assert_no_sensitive_leak(
            &cleaned,
            &["日本1号", "203.0.113.88", "ops_zhangsan", "MySecret123"]
        )
        .is_ok());
    }

    #[test]
    fn sanitizes_basic_auth_url_creds_and_cli_secret_flags() {
        let cmd = r#"curl -H "Authorization: Basic YWRtaW46c2VjcmV0MTIz" -u admin:PanelPass99 https://dbuser:UrlPass88@example.com/api && mysql -u root -pMyDbPass77 -e "SHOW PROCESSLIST;" && redis-cli -a RedisPass66 ping"#;
        let cleaned = sanitize_command_output(cmd, &[]);
        assert!(!cleaned.contains("YWRtaW46c2VjcmV0MTIz"));
        assert!(!cleaned.contains("PanelPass99"));
        assert!(!cleaned.contains("UrlPass88"));
        assert!(!cleaned.contains("MyDbPass77"));
        assert!(!cleaned.contains("RedisPass66"));
        assert!(cleaned.contains("SHOW PROCESSLIST;"));
    }
}
