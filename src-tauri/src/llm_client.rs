use crate::sanitizer::SanitizedPayload;
use serde::{Deserialize, Serialize};
use std::time::Duration;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum LlmError {
    #[error("请先在设置页配置大模型 API 地址、模型名和 API Key")]
    NotConfigured,
    #[error("请求大模型接口失败: {0}")]
    Http(#[from] reqwest::Error),
    #[error("大模型接口返回错误 ({status}): {body}")]
    ApiError { status: u16, body: String },
    #[error("无法解析大模型返回的 JSON 决策: {0}")]
    ParseError(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SuggestedCommand {
    pub title: String,
    pub command: String,
    pub explanation: String,
    #[serde(default = "default_true")]
    pub needs_confirm: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LlmDecision {
    pub decision: String,   // upgrade_now | security_only | hold | snapshot_first
    pub risk_level: String, // low | medium | high
    pub summary: String,
    #[serde(default)]
    pub pre_checks: Vec<String>,
    #[serde(default)]
    pub commands: Vec<SuggestedCommand>,
    #[serde(default)]
    pub rollback_hint: String,
}

#[derive(Serialize)]
struct ChatMessage<'a> {
    role: &'a str,
    content: &'a str,
}

#[derive(Serialize)]
struct ChatCompletionRequest<'a> {
    model: &'a str,
    temperature: f32,
    messages: Vec<ChatMessage<'a>>,
}

#[derive(Deserialize)]
struct ChatCompletionResponse {
    choices: Vec<ChatChoice>,
}

#[derive(Deserialize)]
struct ChatChoice {
    message: ChatChoiceMessage,
}

#[derive(Deserialize)]
struct ChatChoiceMessage {
    content: Option<String>,
}

const SYSTEM_PROMPT: &str = r#"你是一名严谨的 Linux 运维顾问，服务对象是不熟悉命令行的 VPS 新手用户。
你会收到一份已经去标识化的服务器状态摘要 JSON（含 anon_id、发行版/版本、包管理器 pkg_manager、内核、更新数、磁盘/内存余量、关键服务状态、本地风险标记以及只读安全基线 security_baseline）。

请严格只输出一个合法 JSON 对象，不要附加任何 Markdown 解释或多余文字，字段结构如下：
{
  "decision": "upgrade_now" | "security_only" | "hold" | "snapshot_first",
  "risk_level": "low" | "medium" | "high",
  "summary": "用 1-2 句通俗易懂的中文告诉小白现在该怎么做、为什么（如有明显安全隐患可顺带提醒）",
  "pre_checks": ["升级前建议检查的事项（通俗中文）"],
  "commands": [
    {
      "title": "简短步骤名称",
      "command": "匹配该系统 pkg_manager 的单步安全命令（Debian/Ubuntu 用 apt-get，Rocky/Alma/CentOS/RHEL 用 dnf 或 yum，Alpine 用 apk，避免交互式提示）",
      "explanation": "用大白话解释这条命令的作用",
      "needs_confirm": true
    }
  ],
  "rollback_hint": "万一升级异常时的简单回滚或补救建议"
}

决策原则：
1. 根据 pkg_manager 输出正确的包管理命令，绝不要在 Alpine 或 Rocky 上输出 apt-get。
2. 若磁盘余量极低（disk_critically_low）或正在运行数据库/面板且有内核更新或待重启，优先建议 snapshot_first 或 hold。
3. 若系统已接近/超过 EOL（os_eol_or_near_eol），优先建议 snapshot_first，提醒先备份再做大版本迁移。
4. 若仅存在安全更新且资源充足、无高危服务冲突，可建议 security_only 或 upgrade_now。
5. 严禁输出修改 SSH 端口、启用/重置防火墙（如 ufw enable / iptables）或 rm -rf 等高危破坏性命令。
6. 若 security_baseline.control_panels 非空（例如检测到宝塔 bt_panel / aaPanel / 1Panel 等管理面板），切勿建议通过命令行开启或调整系统防火墙，应提醒用户仅在管理面板后台或云厂商安全组中管理端口规则，避免与面板自带防火墙冲突锁死 SSH。"#;

fn is_loopback_host(parsed: &url::Url) -> bool {
    match parsed.host() {
        Some(url::Host::Domain(d)) => d.eq_ignore_ascii_case("localhost"),
        Some(url::Host::Ipv4(ip)) => ip.is_loopback(),
        Some(url::Host::Ipv6(ip)) => ip.is_loopback(),
        None => false,
    }
}

fn validate_base_url(base_url: &str) -> Result<(String, bool), LlmError> {
    let trimmed = base_url.trim().trim_end_matches('/');
    let parsed = url::Url::parse(trimmed).map_err(|_| {
        LlmError::ParseError(
            "大模型 API 地址格式无效，请输入完整的 https:// 接口地址（或本机 http://localhost:...）"
                .to_string(),
        )
    })?;
    let loopback = is_loopback_host(&parsed);
    match parsed.scheme() {
        "https" if parsed.host().is_some() => Ok((trimmed.to_string(), loopback)),
        "http" if loopback => Ok((trimmed.to_string(), true)),
        _ => Err(LlmError::ParseError(
            "为防止 API Key 明文传输，远程大模型接口必须使用 https://（仅本机 localhost / 127.0.0.1 / [::1] 允许 http://）"
                .to_string(),
        )),
    }
}

pub fn is_loopback_endpoint(base_url: &str) -> bool {
    let trimmed = base_url.trim().trim_end_matches('/');
    url::Url::parse(trimmed)
        .map(|u| is_loopback_host(&u))
        .unwrap_or(false)
}

pub fn validate_endpoint_config(base_url: &str, model: &str) -> Result<bool, LlmError> {
    if model.trim().is_empty() {
        return Err(LlmError::ParseError("模型名称不能为空".to_string()));
    }
    let (_, is_loopback) = validate_base_url(base_url)?;
    Ok(is_loopback)
}

fn build_chat_endpoint(base_url: &str) -> Result<(String, bool), LlmError> {
    let (valid, is_loopback) = validate_base_url(base_url)?;
    let endpoint = if valid.ends_with("/chat/completions") {
        valid
    } else {
        format!("{valid}/chat/completions")
    };
    Ok((endpoint, is_loopback))
}

fn apply_optional_bearer(
    req: reqwest::RequestBuilder,
    api_key: &str,
) -> reqwest::RequestBuilder {
    let trimmed = api_key.trim();
    if trimmed.is_empty() {
        req
    } else {
        req.bearer_auth(trimmed)
    }
}

pub fn extract_json_object(raw: &str) -> Result<LlmDecision, LlmError> {
    let trimmed = raw.trim();
    let stripped = trimmed
        .strip_prefix("```json")
        .or_else(|| trimmed.strip_prefix("```"))
        .map(|s| s.trim().trim_end_matches("```").trim())
        .unwrap_or(trimmed);

    let candidate = if let (Some(start), Some(end)) = (stripped.find('{'), stripped.rfind('}')) {
        &stripped[start..=end]
    } else {
        stripped
    };

    let mut parsed: LlmDecision =
        serde_json::from_str(candidate).map_err(|e| LlmError::ParseError(e.to_string()))?;

    if !matches!(
        parsed.decision.as_str(),
        "upgrade_now" | "security_only" | "hold" | "snapshot_first"
    ) {
        parsed.decision = "snapshot_first".to_string();
    }
    if !matches!(parsed.risk_level.as_str(), "low" | "medium" | "high") {
        parsed.risk_level = "medium".to_string();
    }
    Ok(parsed)
}

pub fn normalize_language(raw: &str) -> &'static str {
    let lower = raw.trim().to_ascii_lowercase();
    if lower.starts_with("en") {
        "en"
    } else if lower == "zh-tw" || lower == "zh-hk" || lower.contains("hant") {
        "zh-TW"
    } else if lower.starts_with("ja") {
        "ja"
    } else {
        "zh-CN"
    }
}

fn language_instruction(lang: &str) -> &'static str {
    match normalize_language(lang) {
        "en" => "\n\nOUTPUT LANGUAGE REQUIREMENT: Write ALL human-readable JSON string values (summary, pre_checks, title, explanation, rollback_hint, conclusion, findings) strictly in clear, beginner-friendly English. Keep JSON keys and enum values (decision, risk_level, status) unchanged.",
        "zh-TW" => "\n\n輸出語言要求：所有面向使用者的 JSON 字串欄位（summary、pre_checks、title、explanation、rollback_hint、conclusion、findings）均必須使用通順自然的繁體中文（台灣/港澳常用術語）。保持 JSON 鍵名與列舉值不變。",
        "ja" => "\n\n出力言語の要件：ユーザー向けのすべての JSON 文字列フィールド（summary、pre_checks、title、explanation、rollback_hint、conclusion、findings）は、必ず分かりやすく自然な日本語で記述してください。JSON のキー名および列挙値（decision、risk_level、status）は変更しないでください。",
        _ => "\n\n输出语言要求：所有面向用户的 JSON 字符串字段（summary、pre_checks、title、explanation、rollback_hint、conclusion、findings）均必须使用通俗易懂的简体中文。保持 JSON 键名与枚举值不变。",
    }
}

pub async fn request_upgrade_decision(
    base_url: &str,
    api_key: &str,
    model: &str,
    payload: &SanitizedPayload,
    language: &str,
) -> Result<LlmDecision, LlmError> {
    if base_url.trim().is_empty() || model.trim().is_empty() {
        return Err(LlmError::NotConfigured);
    }
    let (endpoint, is_loopback) = build_chat_endpoint(base_url)?;
    if !is_loopback && api_key.trim().is_empty() {
        return Err(LlmError::NotConfigured);
    }

    let payload_json = serde_json::to_string_pretty(payload)
        .map_err(|e| LlmError::ParseError(e.to_string()))?;
    let pkg_hint = if payload.pkg_manager.trim().is_empty() {
        "auto"
    } else {
        payload.pkg_manager.as_str()
    };
    let system_prompt = format!("{SYSTEM_PROMPT}{}", language_instruction(language));
    let user_msg = format!(
        "Sanitized VPS inspection summary for {} {} (pkg_manager: {}). Return the upgrade decision JSON matching this OS and package manager:\n{}",
        payload.distro, payload.distro_version, pkg_hint, payload_json
    );

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(45))
        .build()?;

    let req_body = ChatCompletionRequest {
        model: model.trim(),
        temperature: 0.2,
        messages: vec![
            ChatMessage {
                role: "system",
                content: &system_prompt,
            },
            ChatMessage {
                role: "user",
                content: &user_msg,
            },
        ],
    };

    let resp = apply_optional_bearer(client.post(endpoint), api_key)
        .json(&req_body)
        .send()
        .await?;

    let status = resp.status().as_u16();
    if !resp.status().is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(LlmError::ApiError { status, body });
    }

    let parsed: ChatCompletionResponse = resp.json().await?;
    let content = parsed
        .choices
        .into_iter()
        .next()
        .and_then(|c| c.message.content)
        .ok_or_else(|| LlmError::ParseError("模型返回为空".into()))?;

    extract_json_object(&content)
}

pub async fn test_llm_connection(
    base_url: &str,
    api_key: &str,
    model: &str,
) -> Result<String, LlmError> {
    if base_url.trim().is_empty() || model.trim().is_empty() {
        return Err(LlmError::NotConfigured);
    }
    let (endpoint, is_loopback) = build_chat_endpoint(base_url)?;
    if !is_loopback && api_key.trim().is_empty() {
        return Err(LlmError::NotConfigured);
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()?;

    let req_body = ChatCompletionRequest {
        model: model.trim(),
        temperature: 0.0,
        messages: vec![ChatMessage {
            role: "user",
            content: "Reply with OK only.",
        }],
    };

    let resp = apply_optional_bearer(client.post(endpoint), api_key)
        .json(&req_body)
        .send()
        .await?;

    let status = resp.status().as_u16();
    if !resp.status().is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(LlmError::ApiError { status, body });
    }

    Ok("连接成功，大模型接口可用".to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FollowupStep {
    pub title: String,
    #[serde(default)]
    pub command: String,
    pub explanation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommandFollowupAnalysis {
    pub status: String, // "normal" | "attention" | "action_needed"
    pub conclusion: String,
    #[serde(default)]
    pub findings: Vec<String>,
    #[serde(default)]
    pub next_steps: Vec<FollowupStep>,
}

const FOLLOWUP_SYSTEM_PROMPT: &str = r#"你是一名严谨的 Linux 多发行版运维顾问（覆盖 Debian/Ubuntu、Rocky/AlmaLinux/CentOS/RHEL、Alpine 等），服务对象是 VPS 新手用户。
用户刚刚在服务器上执行了一条命令，你会收到脱敏后的服务器摘要（含 distro 与 pkg_manager）、执行的命令、退出码以及脱敏后的命令输出片段。

请严格只输出一个合法 JSON 对象，不要附加任何 Markdown 解释或多余文字，字段结构如下：
{
  "status": "normal" | "attention" | "action_needed",
  "conclusion": "用 1-2 句通俗易懂的大白话，直接告诉小白这次命令输出说明了什么问题或结果",
  "findings": ["从输出中提炼出的关键发现 1（通俗中文）", "关键发现 2"],
  "next_steps": [
    {
      "title": "建议的下一步操作标题",
      "command": "匹配该服务器发行版与 pkg_manager 的单步安全命令；如果只需观察或手动调整配置则留空字符串 \"\"",
      "explanation": "通俗解释为什么建议这样做以及预期效果"
    }
  ]
}

原则：
1. 结合具体数字和进程名用人话解读（例如内存/Swap 余量、占内存最高的进程、更新是否成功）。
2. 若输出正常且无需额外操作，status 填 "normal"，next_steps 可只给 0-1 条轻量建议。
3. 严禁建议 rm -rf、改 SSH 端口、ufw enable 或重置/修改防火墙等高危破坏性命令；若检测到宝塔/1Panel 等管理面板（control_panels 非空），防火墙相关操作必须建议用户在面板后台或云厂商安全组中操作。"#;

pub fn extract_followup_json(raw: &str) -> Result<CommandFollowupAnalysis, LlmError> {
    let trimmed = raw.trim();
    let stripped = trimmed
        .strip_prefix("```json")
        .or_else(|| trimmed.strip_prefix("```"))
        .map(|s| s.trim().trim_end_matches("```").trim())
        .unwrap_or(trimmed);

    let candidate = if let (Some(start), Some(end)) = (stripped.find('{'), stripped.rfind('}')) {
        &stripped[start..=end]
    } else {
        stripped
    };

    let mut parsed: CommandFollowupAnalysis =
        serde_json::from_str(candidate).map_err(|e| LlmError::ParseError(e.to_string()))?;
    if !matches!(
        parsed.status.as_str(),
        "normal" | "attention" | "action_needed"
    ) {
        parsed.status = "attention".to_string();
    }
    Ok(parsed)
}

#[allow(clippy::too_many_arguments)]
pub async fn request_command_followup(
    base_url: &str,
    api_key: &str,
    model: &str,
    payload: &SanitizedPayload,
    command: &str,
    exit_code: Option<i32>,
    sanitized_output: &str,
    language: &str,
) -> Result<CommandFollowupAnalysis, LlmError> {
    if base_url.trim().is_empty() || model.trim().is_empty() {
        return Err(LlmError::NotConfigured);
    }
    let (endpoint, is_loopback) = build_chat_endpoint(base_url)?;
    if !is_loopback && api_key.trim().is_empty() {
        return Err(LlmError::NotConfigured);
    }

    let payload_json = serde_json::to_string_pretty(payload)
        .map_err(|e| LlmError::ParseError(e.to_string()))?;
    let system_prompt = format!("{FOLLOWUP_SYSTEM_PROMPT}{}", language_instruction(language));
    let user_msg = format!(
        "Sanitized server summary:\n{}\n\nExecuted command:\n{}\n\nExit code: {}\n\nSanitized command output:\n{}",
        payload_json,
        command,
        exit_code
            .map(|c| c.to_string())
            .unwrap_or_else(|| "unknown".to_string()),
        if sanitized_output.trim().is_empty() {
            "(no stdout)"
        } else {
            sanitized_output
        }
    );

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(45))
        .build()?;

    let req_body = ChatCompletionRequest {
        model: model.trim(),
        temperature: 0.2,
        messages: vec![
            ChatMessage {
                role: "system",
                content: &system_prompt,
            },
            ChatMessage {
                role: "user",
                content: &user_msg,
            },
        ],
    };

    let resp = apply_optional_bearer(client.post(endpoint), api_key)
        .json(&req_body)
        .send()
        .await?;

    let status = resp.status().as_u16();
    if !resp.status().is_success() {
        let body = resp.text().await.unwrap_or_default();
        return Err(LlmError::ApiError { status, body });
    }

    let parsed: ChatCompletionResponse = resp.json().await?;
    let content = parsed
        .choices
        .into_iter()
        .next()
        .and_then(|c| c.message.content)
        .ok_or_else(|| LlmError::ParseError("模型返回为空".into()))?;

    extract_followup_json(&content)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn enforces_https_for_remote_endpoints() {
        let (ep, loopback) = build_chat_endpoint("https://api.openai.com/v1").unwrap();
        assert_eq!(ep, "https://api.openai.com/v1/chat/completions");
        assert!(!loopback);

        let (_, loopback_ip) = build_chat_endpoint("http://127.0.0.1:11434/v1").unwrap();
        assert!(loopback_ip);
        let (_, loopback_host) = build_chat_endpoint("http://localhost:11434/v1").unwrap();
        assert!(loopback_host);
        let (_, loopback_v6) = build_chat_endpoint("http://[::1]:11434/v1").unwrap();
        assert!(loopback_v6);

        // Must reject plain HTTP remote hosts AND localhost prefix spoofing
        assert!(build_chat_endpoint("http://api.example.com/v1").is_err());
        assert!(build_chat_endpoint("http://localhost.evil.com/v1").is_err());
    }

    #[test]
    fn parses_fenced_llm_json() {
        let raw = r#"```json
{
  "decision": "security_only",
  "risk_level": "low",
  "summary": "系统状态健康，建议只安装 3 个安全补丁。",
  "pre_checks": ["确认磁盘空间充足"],
  "commands": [
    {
      "title": "更新软件列表",
      "command": "apt-get update",
      "explanation": "刷新软件包目录，不会改动已安装程序",
      "needs_confirm": true
    }
  ],
  "rollback_hint": "如需回退可从云厂商快照恢复"
}
```"#;
        let dec = extract_json_object(raw).unwrap();
        assert_eq!(dec.decision, "security_only");
        assert_eq!(dec.risk_level, "low");
        assert_eq!(dec.commands.len(), 1);
    }

    #[test]
    fn parses_command_followup_json() {
        let raw = r#"```json
{
  "status": "attention",
  "conclusion": "当前 1GB 物理内存较紧张（仅剩 253MB），但已配置 4GB Swap 兜底。",
  "findings": ["mysqld 占用约 15.6% 内存", "apache2 多个工作进程合计占用较高"],
  "next_steps": [
    {
      "title": "查看 Apache 并发配置",
      "command": "apachectl -V | grep -i mpm",
      "explanation": "确认当前工作模式以便按需调小最大进程数"
    }
  ]
}
```"#;
        let analysis = extract_followup_json(raw).unwrap();
        assert_eq!(analysis.status, "attention");
        assert_eq!(analysis.findings.len(), 2);
        assert_eq!(analysis.next_steps.len(), 1);
    }

    #[test]
    fn normalizes_supported_app_languages() {
        assert_eq!(normalize_language("en-US"), "en");
        assert_eq!(normalize_language("zh-TW"), "zh-TW");
        assert_eq!(normalize_language("zh-Hant-HK"), "zh-TW");
        assert_eq!(normalize_language("ja-JP"), "ja");
        assert_eq!(normalize_language("zh-CN"), "zh-CN");
        assert_eq!(normalize_language("fr-FR"), "zh-CN");
        assert!(language_instruction("en").contains("English"));
        assert!(language_instruction("ja").contains("日本語"));
        assert!(language_instruction("zh-TW").contains("繁體中文"));
    }
}
