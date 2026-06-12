# 一键构建「绿色便携版」到 build-portable\
# 用法：在项目根目录执行  powershell -ExecutionPolicy Bypass -File scripts\build-portable.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
function Step($m) { Write-Host "`n==> $m" -ForegroundColor Cyan }

$out = Join-Path $root 'build-portable'
$app = Join-Path $out 'app'
New-Item -ItemType Directory -Force -Path $app | Out-Null

Step '1/6 安装依赖（如缺失）'
if (-not (Test-Path (Join-Path $root 'node_modules'))) { & npm install }

Step '2/6 构建前端'
& npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }

Step '3/6 打包服务端为独立 server.cjs'
& npx esbuild server/index.ts --bundle --platform=node --format=cjs --target=node18 `
    --outfile="$app\server.cjs" --external:bufferutil --external:utf-8-validate
if (-not (Test-Path "$app\server.cjs")) { throw '服务端打包失败' }

Step '4/6 复制前端资源到 app\public'
$public = Join-Path $app 'public'
if (Test-Path $public) { Remove-Item -Recurse -Force $public }
New-Item -ItemType Directory -Force -Path $public | Out-Null
Copy-Item -Recurse -Force "$root\client\dist\*" $public

Step '5/6 准备便携 node.exe 与 cloudflared.exe'
$nodePath = (Get-Command node).Source
Copy-Item $nodePath "$app\node.exe" -Force
$cf = Join-Path $root 'bin\cloudflared.exe'
if (-not (Test-Path $cf)) {
    Write-Host '   下载 cloudflared...' -ForegroundColor DarkGray
    $ProgressPreference = 'SilentlyContinue'
    $arch = $env:PROCESSOR_ARCHITECTURE
    $f = if ($arch -eq 'ARM64') { 'cloudflared-windows-arm64.exe' } else { 'cloudflared-windows-amd64.exe' }
    New-Item -ItemType Directory -Force -Path (Join-Path $root 'bin') | Out-Null
    Invoke-WebRequest "https://github.com/cloudflare/cloudflared/releases/latest/download/$f" -OutFile $cf
}
Copy-Item $cf "$app\cloudflared.exe" -Force

Step '6/6 编译启动器为 德州筹码.exe'
if (-not (Get-Module -ListAvailable -Name ps2exe)) {
    try { Install-PackageProvider -Name NuGet -MinimumVersion 2.8.5.201 -Force -Scope CurrentUser | Out-Null } catch {}
    try { Set-PSRepository -Name PSGallery -InstallationPolicy Trusted } catch {}
    Install-Module -Name ps2exe -Scope CurrentUser -Force -AllowClobber
}
Import-Module ps2exe
Invoke-ps2exe -inputFile "$root\portable-src\launcher.ps1" -outputFile "$out\德州筹码.exe" `
    -title '德州筹码' -product '德州筹码' -description '德州扑克筹码记分 · 本地/异地联机' `
    -company 'TexasChips' -version '1.0.0' | Out-Null

Write-Host "`n完成！便携版位于：$out" -ForegroundColor Green
Write-Host '把整个 build-portable 文件夹拷给谁，谁双击 德州筹码.exe 即可开服。' -ForegroundColor Green
Get-ChildItem $out | Select-Object Name, @{n = 'MB'; e = { [math]::Round((Get-Item $_.FullName).Length / 1MB, 2) } } | Format-Table -AutoSize
