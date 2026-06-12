@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 德州筹码 · 异地联机（Cloudflare 隧道）
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0异地联机.ps1"
pause
