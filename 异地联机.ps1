# 异地联机：本地起服务器 + Cloudflare 临时隧道，得到公网网址发给异地好友。
# 关闭本窗口 = 隧道和服务器一起停止，公网网址立即失效（很私密）。
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Set-Location $root
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

function Fail($msg) { Write-Host "`n[错误] $msg" -ForegroundColor Red; Read-Host "按回车退出"; exit 1 }

# 1. Node 检查
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Fail "未检测到 Node.js，请先安装：https://nodejs.org/zh-cn"
}

# 2. cloudflared 准备（缺失则自动下载到 bin\）
$cf = Join-Path $root 'bin\cloudflared.exe'
if (-not (Test-Path $cf)) {
    Write-Host "首次使用，正在下载 cloudflared（约 50MB，仅一次）..." -ForegroundColor Cyan
    try {
        $ProgressPreference = 'SilentlyContinue'
        $arch = $env:PROCESSOR_ARCHITECTURE
        $f = if ($arch -eq 'ARM64') { 'cloudflared-windows-arm64.exe' } else { 'cloudflared-windows-amd64.exe' }
        New-Item -ItemType Directory -Force -Path (Join-Path $root 'bin') | Out-Null
        Invoke-WebRequest "https://github.com/cloudflare/cloudflared/releases/latest/download/$f" -OutFile $cf
    }
    catch { Fail "cloudflared 下载失败，请检查网络。$_" }
}

# 3. 依赖 + 构建（仅首次）
if (-not (Test-Path (Join-Path $root 'node_modules'))) {
    Write-Host "首次运行，安装依赖（仅一次，可能几分钟）..." -ForegroundColor Cyan
    & npm install
    if ($LASTEXITCODE -ne 0) { Fail "依赖安装失败" }
}
if (-not (Test-Path (Join-Path $root 'client\dist\index.html'))) {
    Write-Host "正在构建前端..." -ForegroundColor Cyan
    & npm run build
    if ($LASTEXITCODE -ne 0) { Fail "构建失败" }
}

$server = $null
$tunnel = $null
try {
    # 4. 启动本地服务器（隐藏窗口，生产模式 3001）
    Write-Host "启动本地服务器(端口 3001)..." -ForegroundColor Cyan
    $env:NODE_ENV = 'production'
    $server = Start-Process -FilePath "npx.cmd" -ArgumentList "tsx", "server/index.ts" -PassThru -WindowStyle Hidden

    # 5. 启动隧道，捕获公网网址
    Write-Host "正在建立 Cloudflare 公网隧道（约 5~10 秒）..." -ForegroundColor Cyan
    $log = Join-Path $env:TEMP ("cf_" + [guid]::NewGuid().ToString('N') + ".log")
    "" | Out-File $log -Encoding utf8
    $tunnel = Start-Process -FilePath $cf -ArgumentList "tunnel", "--no-autoupdate", "--url", "http://localhost:3001" `
        -PassThru -WindowStyle Hidden -RedirectStandardError $log

    $publicUrl = $null
    for ($i = 0; $i -lt 50; $i++) {
        Start-Sleep -Milliseconds 800
        if ($tunnel.HasExited) { break }
        $hit = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($hit) { $publicUrl = $hit.Matches[0].Value; break }
    }
    if (-not $publicUrl) { Fail "未能获取公网网址，请关闭窗口重试。" }

    Clear-Host
    Write-Host ""
    Write-Host "  ============================================================" -ForegroundColor Green
    Write-Host "   公网网址（发给异地好友，手机浏览器打开即可）：" -ForegroundColor Green
    Write-Host ""
    Write-Host "     $publicUrl" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "   1) 浏览器已自动打开，你点「好友一起玩 → 创建房间」" -ForegroundColor Gray
    Write-Host "   2) 点右上角菜单，把二维码或房间号发给好友" -ForegroundColor Gray
    Write-Host "   3) 好友打开上面网址、输房间号即可进（异地也行）" -ForegroundColor Gray
    Write-Host ""
    Write-Host "   关闭本窗口 = 关闭服务器和隧道，网址立即失效。" -ForegroundColor DarkGray
    Write-Host "  ============================================================" -ForegroundColor Green

    Start-Process $publicUrl

    # 前台等待，直到隧道或服务器退出
    while (-not $tunnel.HasExited -and -not $server.HasExited) {
        Start-Sleep -Seconds 2
    }
}
finally {
    Write-Host "`n正在关闭服务器和隧道..." -ForegroundColor DarkGray
    if ($tunnel -and -not $tunnel.HasExited) { taskkill /PID $tunnel.Id /T /F 2>$null | Out-Null }
    if ($server -and -not $server.HasExited) { taskkill /PID $server.Id /T /F 2>$null | Out-Null }
    Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
}
