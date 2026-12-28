use base64::{engine::general_purpose::STANDARD as B64, Engine};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Write;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PickedImportFile {
    pub filename: String,
    pub content_base64: String,
}

/// Strictly validate an external URL before storing or opening in the OS default browser.
/// Only `https://` and `http://` URLs with a valid host are permitted (blocks `javascript:`, `file:`, `cmd:`, etc.).
pub fn validate_external_url(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    let parsed = url::Url::parse(trimmed)
        .map_err(|_| "外部链接格式无效，必须是以 https:// 或 http:// 开头的完整网址".to_string())?;
    if !matches!(parsed.scheme(), "https" | "http") {
        return Err("出于安全保护，仅允许打开 https:// 或 http:// 协议的网页链接".to_string());
    }
    if parsed.host_str().unwrap_or("").trim().is_empty() {
        return Err("外部链接缺少有效域名或主机地址".to_string());
    }
    Ok(trimmed.to_string())
}

pub fn open_url_in_browser(raw_url: &str) -> Result<(), String> {
    let valid = validate_external_url(raw_url)?;
    open::that_detached(&valid).map_err(|e| format!("无法唤起系统默认浏览器：{e}"))
}

pub fn open_local_directory(dir_path: &Path) -> Result<(), String> {
    if !dir_path.exists() || !dir_path.is_dir() {
        return Err("本地数据目录不存在".to_string());
    }
    open::that_detached(dir_path).map_err(|e| format!("无法在资源管理器中打开目录：{e}"))
}

pub async fn save_export_file_dialog(
    default_filename: String,
    content: String,
    filter_name: String,
    extensions: Vec<String>,
) -> Result<Option<String>, String> {
    tokio::task::spawn_blocking(move || {
        let mut dialog = rfd::FileDialog::new().set_file_name(&default_filename);
        if let Some(start_dir) = dirs::download_dir().or_else(dirs::desktop_dir) {
            if start_dir.exists() {
                dialog = dialog.set_directory(start_dir);
            }
        }
        let ext_refs: Vec<&str> = extensions.iter().map(String::as_str).collect();
        if !ext_refs.is_empty() {
            dialog = dialog.add_filter(&filter_name, &ext_refs);
        }

        let Some(chosen_path) = dialog.save_file() else {
            return Ok(None);
        };

        let mut tmp_os = chosen_path.as_os_str().to_os_string();
        tmp_os.push(".part.tmp");
        let tmp_path = std::path::PathBuf::from(tmp_os);
        let write_res = (|| -> std::io::Result<()> {
            #[cfg(unix)]
            {
                use std::os::unix::fs::OpenOptionsExt;
                let mut f = fs::OpenOptions::new()
                    .create(true)
                    .truncate(true)
                    .write(true)
                    .mode(0o600)
                    .open(&tmp_path)?;
                f.write_all(content.as_bytes())?;
                f.sync_all()?;
            }
            #[cfg(not(unix))]
            {
                let mut f = fs::File::create(&tmp_path)?;
                f.write_all(content.as_bytes())?;
                f.sync_all()?;
            }
            fs::rename(&tmp_path, &chosen_path)
        })();

        if write_res.is_err() {
            let _ = fs::remove_file(&tmp_path);
            let mut f = fs::File::create(&chosen_path)
                .map_err(|e| format!("写入导出文件失败：{e}"))?;
            f.write_all(content.as_bytes())
                .map_err(|e| format!("写入导出文件失败：{e}"))?;
            let _ = f.sync_all();
        }

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = fs::set_permissions(&chosen_path, fs::Permissions::from_mode(0o600));
        }

        Ok(Some(chosen_path.display().to_string()))
    })
    .await
    .map_err(|e| format!("文件保存对话框执行异常：{e}"))?
}

pub async fn pick_private_key_dialog() -> Result<Option<String>, String> {
    tokio::task::spawn_blocking(move || {
        let mut dialog = rfd::FileDialog::new().set_title("选择本地 SSH 私钥文件");
        if let Some(home) = dirs::home_dir() {
            let ssh_dir = home.join(".ssh");
            if ssh_dir.is_dir() {
                dialog = dialog.set_directory(ssh_dir);
            } else if home.is_dir() {
                dialog = dialog.set_directory(home);
            }
        }
        Ok(dialog.pick_file().map(|p| p.display().to_string()))
    })
    .await
    .map_err(|e| format!("文件选择对话框执行异常：{e}"))?
}

pub async fn pick_import_file_dialog() -> Result<Option<PickedImportFile>, String> {
    tokio::task::spawn_blocking(move || {
        let mut dialog = rfd::FileDialog::new()
            .set_title("选择要导入的加密备份或历史表格文件")
            .add_filter(
                "加密备份与历史文件 (.vpsbak / .json / .csv)",
                &["vpsbak", "json", "csv"],
            )
            .add_filter("加密备份文件 (.vpsbak)", &["vpsbak"])
            .add_filter("历史 JSON 备份", &["json"])
            .add_filter("历史 CSV 表格", &["csv"]);
        if let Some(start_dir) = dirs::download_dir().or_else(dirs::desktop_dir) {
            if start_dir.exists() {
                dialog = dialog.set_directory(start_dir);
            }
        }
        let Some(chosen_path) = dialog.pick_file() else {
            return Ok(None);
        };
        let meta = fs::metadata(&chosen_path).map_err(|e| format!("读取所选文件信息失败：{e}"))?;
        if meta.len() > 10 * 1024 * 1024 {
            return Err("所选文件超过 10MB，不支持导入".to_string());
        }
        let bytes = fs::read(&chosen_path).map_err(|e| format!("读取导入文件失败：{e}"))?;
        let filename = chosen_path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "import".to_string());
        Ok(Some(PickedImportFile {
            filename,
            content_base64: B64.encode(&bytes),
        }))
    })
    .await
    .map_err(|e| format!("文件选择对话框执行异常：{e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_http_and_https_urls_and_blocks_unsafe_schemes() {
        assert!(validate_external_url("https://console.cloud.example.com/vps").is_ok());
        assert!(validate_external_url("http://127.0.0.1:8080/panel").is_ok());
        assert!(validate_external_url("javascript:alert(1)").is_err());
        assert!(validate_external_url("file:///C:/Windows/System32/calc.exe").is_err());
        assert!(validate_external_url("cmd://run").is_err());
        assert!(validate_external_url("not-a-url").is_err());
    }
}
