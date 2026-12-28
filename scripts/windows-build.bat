@echo off
chcp 65001 >nul
cd /d "%~dp0.."
echo [1/3] 安装/核对前端依赖...
call npm install
if errorlevel 1 (
  echo 前端依赖安装失败，请先运行 scripts\windows-setup-check.ps1 检查环境。
  pause
  exit /b 1
)
echo [2/3] 运行 Rust 核心安全单元测试...
pushd src-tauri
call cargo test
if errorlevel 1 (
  popd
  echo 单元测试未通过，已停止打包。
  pause
  exit /b 1
)
popd
echo [3/3] 打包 Windows 安装包（NSIS .exe 与 .msi）...
call npm run tauri build
if errorlevel 1 (
  echo 打包失败，请检查上方错误信息。
  pause
  exit /b 1
)
echo.
echo 打包成功！安装包位于：src-tauri\target\release\bundle\nsis\
pause
