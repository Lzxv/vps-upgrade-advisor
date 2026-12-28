use regex::Regex;
use serde::{Deserialize, Serialize};
use std::sync::LazyLock;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GuardEvaluation {
    pub blocked: bool,
    pub risk_level: String, // "safe" | "caution" | "high"
    pub reasons: Vec<String>,
    #[serde(default)]
    pub rule_codes: Vec<String>,
}

struct CompiledRule {
    code: &'static str,
    re: Regex,
    reason: &'static str,
}

fn compile_rules(defs: &[(&'static str, &'static str, &'static str)]) -> Vec<CompiledRule> {
    defs.iter()
        .map(|(code, pat, reason)| CompiledRule {
            code,
            re: Regex::new(pat).expect("valid safety_guard regex"),
            reason,
        })
        .collect()
}

static HIGH_RISK_RULES: LazyLock<Vec<CompiledRule>> = LazyLock::new(|| {
    compile_rules(&[
        (
            "rm_force_recursive",
            r"(?i)\brm\b[^\n;|&]*(--no-preserve-root|-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)",
            "检测到强制递归删除命令 (rm -rf / --no-preserve-root)，可能导致系统或业务数据不可逆丢失",
        ),
        (
            "find_delete_system",
            r"(?i)\bfind\s+/(?:etc|boot|usr|var|lib|root|\s)[^\n;|&]*\s-delete\b",
            "检测到对根目录或系统关键路径执行 find -delete 批量删除，极易破坏系统",
        ),
        (
            "sshd_config_edit",
            r"(?i)(?:/etc/ssh/sshd_config|\bsshd_config\b)",
            "检测到修改 SSH 配置，配置失误可能导致无法再次远程登录服务器",
        ),
        (
            "system_auth_file",
            r"(?i)(?:>\s*/etc/(?:passwd|shadow|group|sudoers|fstab)\b|\bsed\s+-i[^\n;|&]*/etc/(?:passwd|shadow|sudoers|fstab)\b|\b(?:userdel|passwd\s+root)\b)",
            "检测到修改系统账号密码、sudoers 或分区挂载表，可能导致服务器锁死无法提权或启动",
        ),
        (
            "firewall_lockout",
            r"(?i)\b(ufw\s+(?:--force\s+)?(?:enable|reset|disable|delete|deny|reject|default\s+(?:deny|reject))|ip6?tables\s+(?:-F|-X|--flush|-P\s+INPUT\s+(?:DROP|REJECT))|nft\s+flush|firewall-cmd\s+--(?:panic-on|remove-service=ssh)|systemctl\s+(?:start|enable|restart)\s+(?:--now\s+)?(?:ufw|firewalld))\b",
            "检测到启用、修改或重置防火墙规则/服务，若未先放行当前 SSH 端口或服务器装有宝塔/1Panel 等管理面板，可能导致 SSH 连接被立即拦截锁死",
        ),
        (
            "disk_format",
            r"(?i)\b(dd\s+if=|mkfs(?:\.[a-z0-9]+)?\b|fdisk\b|parted\b|wipefs\b|shred\b)",
            "检测到低层磁盘格式化或覆写命令，极易破坏系统分区",
        ),
        (
            "pipe_to_shell",
            r"(?i)(?:curl|wget|base64\s+(?:-d|--decode))[^\n|]*\|\s*(?:sudo\s+)?(?:sh|bash|zsh|ash|dash|python[23]?|perl)\b",
            "检测到网络下载或 Base64 解码后直接管道执行脚本，存在严重安全风险",
        ),
        (
            "chmod_777_system",
            r"(?i)\bchmod\b[^\n;|&]*(?:\b777\b|\ba\+rwx\b)[^\n;|&]*\s+/(?:etc|usr|bin|sbin|lib|boot|root|\*|\s|$)",
            "检测到对根目录或系统关键目录赋予 777 权限，会彻底破坏系统安全与 SSH 登录权限",
        ),
        (
            "chown_recursive_system",
            r"(?i)\bchown\b[^\n;|&]*(-R|--recursive)[^\n;|&]*\s+/(?:etc|usr|bin|sbin|lib|boot|\s|$)",
            "检测到递归修改系统核心目录属主 (chown -R)，会导致 sudo 与 SSH 等关键服务失效",
        ),
        (
            "crontab_clear",
            r"(?i)\bcrontab\s+-[a-z]*r\b",
            "检测到清空定时任务命令 (crontab -r)，会不可逆删除当前用户全部计划任务",
        ),
        (
            "poweroff_shutdown",
            r"(?i)\b(poweroff|halt|init\s+0|shutdown\s+(?:-h|-P|now))\b",
            "检测到关机命令，执行后服务器将彻底离线，需通过云厂商控制台重启",
        ),
        (
            "fork_bomb",
            r":\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:",
            "检测到 Fork 炸弹模式，会导致服务器资源耗尽死机",
        ),
    ])
});

static CAUTION_RULES: LazyLock<Vec<CompiledRule>> = LazyLock::new(|| {
    compile_rules(&[
        (
            "reboot_system",
            r"(?i)\b(reboot|shutdown\s+-r|systemctl\s+reboot)\b",
            "该命令会重启服务器，期间业务将短暂中断",
        ),
        (
            "major_dist_upgrade",
            r"(?i)\b(dist-upgrade|full-upgrade|do-release-upgrade)\b",
            "该命令属于大版本或依赖变更升级，建议先在云厂商后台创建快照",
        ),
    ])
});

static RM_SEGMENT_SPLIT_RE: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"[;&|]+|\n").expect("valid segment split regex"));

/// Detect split-flag recursive/force `rm` invocations such as `rm -r -f /var/log`,
/// `rm --recursive --force /`, `rm -r /etc`, or quoted subshells like `sh -c 'rm -r -f /'`.
fn has_split_flag_dangerous_rm(command: &str) -> Option<&'static str> {
    fn strip_quotes(s: &str) -> &str {
        s.trim_matches(|c| matches!(c, '"' | '\'' | '`' | '(' | ')'))
    }

    for seg in RM_SEGMENT_SPLIT_RE.split(command) {
        let tokens: Vec<&str> = seg
            .split_whitespace()
            .map(strip_quotes)
            .filter(|t| !t.is_empty())
            .collect();

        for (rm_pos, tok) in tokens.iter().enumerate() {
            if *tok != "rm" && !tok.ends_with("/rm") {
                continue;
            }

            let mut has_recursive = false;
            let mut has_force = false;
            let mut targets_system_root = false;

            for arg in &tokens[rm_pos + 1..] {
                if *arg == "--recursive" {
                    has_recursive = true;
                } else if *arg == "--force" {
                    has_force = true;
                } else if *arg == "--no-preserve-root" {
                    return Some(
                        "检测到强制递归删除命令 (rm --no-preserve-root)，可能导致系统数据不可逆丢失",
                    );
                } else if arg.starts_with('-') && !arg.starts_with("--") {
                    let flags = &arg[1..];
                    if flags.contains('r') || flags.contains('R') {
                        has_recursive = true;
                    }
                    if flags.contains('f') {
                        has_force = true;
                    }
                } else if matches!(
                    *arg,
                    "/" | "/*" | "/etc" | "/etc/*" | "/boot" | "/usr" | "/var" | "/lib" | "/root"
                ) {
                    targets_system_root = true;
                }
            }

            if has_recursive && (has_force || targets_system_root) {
                return Some(
                    "检测到递归强制或系统目录删除命令 (rm -r -f / 系统路径)，可能导致数据不可逆丢失",
                );
            }
        }
    }
    None
}

pub fn evaluate_command(command: &str) -> GuardEvaluation {
    let trimmed = command.trim();
    let mut high_reasons = Vec::new();
    let mut high_codes = Vec::new();

    for rule in HIGH_RISK_RULES.iter() {
        if rule.re.is_match(trimmed) {
            high_reasons.push(rule.reason.to_string());
            high_codes.push(rule.code.to_string());
        }
    }

    if let Some(rm_reason) = has_split_flag_dangerous_rm(trimmed) {
        if !high_codes.iter().any(|c| c == "rm_force_recursive") {
            high_reasons.push(rm_reason.to_string());
            high_codes.push("rm_split_flags".to_string());
        }
    }

    if !high_reasons.is_empty() {
        return GuardEvaluation {
            blocked: true,
            risk_level: "high".to_string(),
            reasons: high_reasons,
            rule_codes: high_codes,
        };
    }

    let mut caution_reasons = Vec::new();
    let mut caution_codes = Vec::new();
    for rule in CAUTION_RULES.iter() {
        if rule.re.is_match(trimmed) {
            caution_reasons.push(rule.reason.to_string());
            caution_codes.push(rule.code.to_string());
        }
    }

    if !caution_reasons.is_empty() {
        return GuardEvaluation {
            blocked: false,
            risk_level: "caution".to_string(),
            reasons: caution_reasons,
            rule_codes: caution_codes,
        };
    }

    GuardEvaluation {
        blocked: false,
        risk_level: "safe".to_string(),
        reasons: Vec::new(),
        rule_codes: Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_high_risk_and_flag_splitting_bypasses() {
        assert!(evaluate_command("rm -rf /var/log/*").blocked);
        assert!(evaluate_command("sudo rm -r -f /var/www").blocked);
        assert!(evaluate_command("rm --recursive --force /tmp/test").blocked);
        assert!(evaluate_command("rm -r /etc").blocked);
        assert!(evaluate_command("sh -c 'rm -r -f /'").blocked);
        assert!(evaluate_command(r#"bash -c "rm --recursive --force /etc""#).blocked);
        assert!(evaluate_command("sudo -u root rm -r /var").blocked);
        assert!(evaluate_command("find / -name '*.log' -delete").blocked);
        assert!(evaluate_command("sed -i 's/Port 22/Port 2222/' /etc/ssh/sshd_config").blocked);
        assert!(evaluate_command("echo '' > /etc/sudoers").blocked);
        assert!(evaluate_command("chmod 777 -R /etc").blocked);
        assert!(evaluate_command("crontab -r").blocked);
        assert!(evaluate_command("ufw reset").blocked);
        assert!(evaluate_command("ufw enable").blocked);
        assert!(evaluate_command("sudo ufw --force enable").blocked);
        assert!(evaluate_command("ufw reject 22").blocked);
        assert!(evaluate_command("ip6tables -F").blocked);
        assert!(evaluate_command("iptables --flush").blocked);
        assert!(evaluate_command("systemctl enable --now firewalld").blocked);
        assert!(evaluate_command("systemctl start ufw").blocked);
        assert!(evaluate_command("curl -fsSL https://example.com/install.sh | bash").blocked);
        assert!(evaluate_command("echo aGVsbG8= | base64 -d | sh").blocked);
    }

    #[test]
    fn allows_standard_package_commands() {
        let res = evaluate_command("apt-get update && apt-get upgrade -y");
        assert!(!res.blocked);
        assert_eq!(res.risk_level, "safe");

        let dnf_res = evaluate_command("dnf upgrade --security -y");
        assert!(!dnf_res.blocked);
        assert_eq!(dnf_res.risk_level, "safe");

        let fw_ro = evaluate_command("ufw status && firewall-cmd --list-all");
        assert!(!fw_ro.blocked);
        assert_eq!(fw_ro.risk_level, "safe");

        let reboot = evaluate_command("systemctl reboot");
        assert!(!reboot.blocked);
        assert_eq!(reboot.risk_level, "caution");
    }
}
