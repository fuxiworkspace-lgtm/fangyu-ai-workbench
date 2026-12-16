@echo off
chcp 65001 >nul
title 房语AI大学生工作台
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [!] 没有找到 Node.js
  echo      请先安装 Node.js 18 或更高版本：https://nodejs.org/
  echo      安装完成后重新双击本文件。
  echo.
  pause
  exit /b 1
)

echo.
echo  正在启动房语AI大学生工作台...
echo  首次使用请到「设置 → AI 模型」填写你自己的 API 配置。
echo  服务窗口可以最小化，但不要关闭；关闭后工作台将停止。
echo.

start "fangyu-workstation-server" /min cmd /c "node ai-proxy.js"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8787/"
echo.
echo  已在浏览器打开工作台。如果页面暂时打不开，请稍等两秒刷新。
echo  要停止服务，请关闭右下角最小化的服务窗口。
echo.
pause
