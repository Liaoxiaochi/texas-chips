@echo off
chcp 65001 >nul
title 允许手机访问（防火墙放行 3001 端口）

:: 自提权到管理员
net session >nul 2>&1
if %errorLevel% neq 0 (
  echo 需要管理员权限来添加防火墙规则，正在请求...
  powershell -Command "Start-Process '%~f0' -Verb RunAs"
  exit /b
)

echo 正在放行 3001 端口（让同一 WiFi 的手机能连上本机）...
powershell -NoProfile -Command ^
  "Remove-NetFirewallRule -DisplayName '德州筹码-手机访问' -ErrorAction SilentlyContinue;" ^
  "New-NetFirewallRule -DisplayName '德州筹码-手机访问' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3001 -Profile Any | Out-Null;" ^
  "Write-Host '已放行 TCP 3001（专用+公用网络）。' -ForegroundColor Green"

echo.
echo 完成！现在手机连同一个 WiFi，浏览器打开电脑显示的地址即可。
echo （如果还连不上，把这台电脑的 WiFi 在系统设置里设为"专用网络"。）
echo.
pause
