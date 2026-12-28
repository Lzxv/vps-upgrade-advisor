@echo off
chcp 65001 >nul
cd /d "%~dp0.."
echo [1/2] 安装/核对前端依赖...
call npm install
if errorlevel 1 (
  echo 前端依赖安装失败，请先运行 scripts\windows-setup-check.ps1 检查环境。
  pause
  exit /b 1
)
echo [2/2] 启动 Windows 桌面开发窗口...
call npm run tauri dev
pause
