$ErrorActionPreference = "SilentlyContinue"
Write-Host "=== VPS 智能运维决策面板 · Windows 环境自检 ===" -ForegroundColor Cyan

$missing = @()

if (Get-Command node -ErrorAction SilentlyContinue) {
    Write-Host "[OK] Node.js: $(node -v)" -ForegroundColor Green
} else {
    Write-Host "[缺失] Node.js 未安装 -> https://nodejs.org/ (推荐 LTS 22)" -ForegroundColor Red
    $missing += "Node.js"
}

if (Get-Command cargo -ErrorAction SilentlyContinue) {
    Write-Host "[OK] Rust Cargo: $(cargo --version)" -ForegroundColor Green
} else {
    Write-Host "[缺失] Rust 未安装 -> https://rustup.rs/ (运行 rustup-init.exe)" -ForegroundColor Red
    $missing += "Rust"
}

$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$hasVcTools = $false
if (Test-Path $vswhere) {
    $vcPath = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
    if ($vcPath) { $hasVcTools = $true }
}
if ($hasVcTools) {
    Write-Host "[OK] Visual Studio C++ Build Tools 已就绪" -ForegroundColor Green
} else {
    Write-Host "[缺失] Visual Studio C++ 生成工具 -> https://visualstudio.microsoft.com/visual-cpp-build-tools/" -ForegroundColor Yellow
    Write-Host "       安装时请勾选「使用 C++ 的桌面开发」工作负载" -ForegroundColor Yellow
    $missing += "VS C++ Build Tools"
}

$wv2Reg1 = "HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
$wv2Reg2 = "HKCU:\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
if ((Test-Path $wv2Reg1) -or (Test-Path $wv2Reg2)) {
    Write-Host "[OK] Microsoft Edge WebView2 Runtime 已安装" -ForegroundColor Green
} else {
    Write-Host "[提示] 未检测到 WebView2，安装包会自动引导安装，也可手动下载：https://developer.microsoft.com/microsoft-edge/webview2/" -ForegroundColor Yellow
}

Write-Host ""
if ($missing.Count -eq 0) {
    Write-Host "全部必备环境已就绪！双击 scripts\windows-dev.bat 启动开发模式，或双击 scripts\windows-build.bat 打包 Windows 安装包。" -ForegroundColor Green
} else {
    Write-Host "请先补装以上缺失项：$($missing -join ', ')" -ForegroundColor Red
    Write-Host "提示：如果不想在本机安装 Rust / VS Build Tools，也可以直接把项目推到 GitHub，使用内置的 GitHub Actions 自动生成 Windows .exe 安装包。" -ForegroundColor Cyan
}
