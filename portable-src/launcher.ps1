# 德州筹码 · 便携版启动器（将由 PS2EXE 编译为 德州筹码.exe）
# 同目录结构：
#   德州筹码.exe
#   app\node.exe  app\cloudflared.exe  app\server.cjs  app\public\
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
try { chcp 65001 > $null } catch {}
$Host.UI.RawUI.WindowTitle = '德州筹码 · 服务器'

# 1. 定位自身所在目录（兼容 PS2EXE 编译后与直接运行 .ps1 两种情况）
function Get-BaseDir {
    if ($PSScriptRoot) { return $PSScriptRoot }
    if ($PSCommandPath) { return Split-Path -Parent $PSCommandPath }
    try {
        $p = [System.Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
        if ($p -and ($p -notmatch 'powershell|pwsh')) { return Split-Path -Parent $p }
    }
    catch {}
    return (Get-Location).Path
}
$base = Get-BaseDir
$app = Join-Path $base 'app'
$node = Join-Path $app 'node.exe'
$server = Join-Path $app 'server.cjs'
$cf = Join-Path $app 'cloudflared.exe'
$public = Join-Path $app 'public'
$port = 3001

function Fail($m) { Write-Host "`n[错误] $m" -ForegroundColor Red; Read-Host '按回车退出'; exit 1 }
if (-not (Test-Path $node)) { Fail "缺少 app\node.exe（请保持文件夹完整）" }
if (-not (Test-Path $server)) { Fail "缺少 app\server.cjs（请保持文件夹完整）" }

# 2. 选择模式（可用环境变量 TX_MODE=1/2 跳过菜单）
$mode = "$env:TX_MODE"
if ($mode.Trim() -eq '') {
    Clear-Host
    Write-Host ''
    Write-Host '   🃏  德州筹码' -ForegroundColor Green
    Write-Host '   ----------------------------------------' -ForegroundColor DarkGray
    Write-Host '   [1] 本机 / 同一 WiFi 玩（断网也行，最快）' -ForegroundColor White
    Write-Host '   [2] 异地联机（开公网网址，外地好友也能进）' -ForegroundColor Yellow
    Write-Host '   ----------------------------------------' -ForegroundColor DarkGray
    $mode = Read-Host '   请输入 1 或 2，回车确认'
}
$useTunnel = ("$mode".Trim() -eq '2')

# 3. 启动本地服务器（隐藏窗口）
$env:NODE_ENV = 'production'
$env:PUBLIC_DIR = $public
$env:PORT = "$port"
$server_proc = Start-Process -FilePath $node -ArgumentList "`"$server`"" -PassThru -WindowStyle Hidden

Start-Sleep -Milliseconds 1200
if ($server_proc.HasExited) { Fail "服务器启动失败（端口 $port 可能被占用）" }

# 本机局域网地址
$lan = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
    Select-Object -First 1).IPAddress
if (-not $lan) { $lan = 'localhost' }
$localUrl = "http://$lan`:$port"

$tunnel_proc = $null
$publicUrl = $null
try {
    if ($useTunnel) {
        if (-not (Test-Path $cf)) { Fail "缺少 app\cloudflared.exe（异地联机需要它）" }
        Write-Host "`n   正在建立公网隧道（约 5~10 秒）..." -ForegroundColor Cyan
        $log = Join-Path $env:TEMP ("cf_" + [guid]::NewGuid().ToString('N') + ".log")
        '' | Out-File $log -Encoding utf8
        $tunnel_proc = Start-Process -FilePath $cf `
            -ArgumentList "tunnel", "--no-autoupdate", "--url", "http://localhost:$port" `
            -PassThru -WindowStyle Hidden -RedirectStandardError $log
        for ($i = 0; $i -lt 60; $i++) {
            Start-Sleep -Milliseconds 800
            if ($tunnel_proc.HasExited) { break }
            $hit = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($hit) { $publicUrl = $hit.Matches[0].Value; break }
        }
        if (-not $publicUrl) { Fail "未能获取公网网址，请检查网络后重试" }
    }

    # 4. 展示信息并打开浏览器
    Clear-Host
    Write-Host ''
    Write-Host '   ============================================' -ForegroundColor Green
    if ($useTunnel) {
        Write-Host '    异地联机已就绪！把下面网址发给好友：' -ForegroundColor Green
        Write-Host ''
        Write-Host "       $publicUrl" -ForegroundColor Yellow
        Write-Host ''
        Write-Host '    好友手机浏览器打开 → 输房间号即可进。' -ForegroundColor Gray
    }
    else {
        Write-Host '    本机服务已就绪！同一 WiFi 的好友打开：' -ForegroundColor Green
        Write-Host ''
        Write-Host "       $localUrl" -ForegroundColor Yellow
        Write-Host ''
        Write-Host '    或扫房主页面里的二维码进房。' -ForegroundColor Gray
    }
    Write-Host '   --------------------------------------------' -ForegroundColor DarkGray
    Write-Host '    你：点「好友一起玩 → 创建房间」拿房间号/二维码' -ForegroundColor Gray
    Write-Host '    关闭本窗口 = 停止服务器，网址立即失效。' -ForegroundColor DarkGray
    Write-Host '   ============================================' -ForegroundColor Green

    $openUrl = if ($useTunnel) { $publicUrl } else { "http://localhost:$port" }
    Start-Process $openUrl

    # 5. 前台守候，直到进程退出或用户关窗
    while (-not $server_proc.HasExited) {
        if ($useTunnel -and $tunnel_proc -and $tunnel_proc.HasExited) { break }
        Start-Sleep -Seconds 2
    }
}
finally {
    Write-Host "`n   正在关闭..." -ForegroundColor DarkGray
    if ($tunnel_proc -and -not $tunnel_proc.HasExited) { taskkill /PID $tunnel_proc.Id /T /F 2>$null | Out-Null }
    if ($server_proc -and -not $server_proc.HasExited) { taskkill /PID $server_proc.Id /T /F 2>$null | Out-Null }
}
