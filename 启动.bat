@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 德州筹码 · 服务器

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装：https://nodejs.org/zh-cn
  pause
  exit /b 1
)

if not exist node_modules (
  echo 首次运行，正在安装依赖（仅需一次，可能要几分钟）...
  call npm install
  if errorlevel 1 ( echo 依赖安装失败 & pause & exit /b 1 )
)

if not exist client\dist\index.html (
  echo 正在构建前端...
  call npm run build
  if errorlevel 1 ( echo 构建失败 & pause & exit /b 1 )
)

echo.
echo ============================================================
echo  服务器即将启动。下方会显示「手机访问」地址（http://本机IP:3001）
echo  让好友手机连同一个 WiFi，浏览器打开该地址即可。
echo  关闭本窗口 = 停止服务器。
echo ============================================================
echo.

start "" http://localhost:3001
call npm start
pause
