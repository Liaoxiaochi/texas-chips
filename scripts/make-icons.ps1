# 生成 PWA 图标（emerald 背景 + 白色黑桃 ♠），输出到 client\public\icons\
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dir = Join-Path $root 'client\public\icons'
New-Item -ItemType Directory -Force -Path $dir | Out-Null

function New-Icon {
    param([int]$size, [string]$path, [bool]$maskable = $false)
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
    $rect = New-Object System.Drawing.Rectangle(0, 0, $size, $size)
    $c1 = [System.Drawing.Color]::FromArgb(16, 185, 129)
    $c2 = [System.Drawing.Color]::FromArgb(4, 120, 87)
    $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $c1, $c2, 45)

    if ($maskable) {
        $g.FillRectangle($bg, $rect)
    }
    else {
        $r = [int]($size * 0.22); $d = $r * 2
        $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
        $gp.AddArc(0, 0, $d, $d, 180, 90)
        $gp.AddArc($size - $d, 0, $d, $d, 270, 90)
        $gp.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
        $gp.AddArc(0, $size - $d, $d, $d, 90, 90)
        $gp.CloseFigure()
        $g.FillPath($bg, $gp)
    }

    $fs = if ($maskable) { [int]($size * 0.40) } else { [int]($size * 0.52) }
    $font = New-Object System.Drawing.Font('Segoe UI Symbol', $fs, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
    $white = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $rectF = New-Object System.Drawing.RectangleF(0, 0, [single]$size, [single]$size)
    $g.DrawString([string][char]0x2660, $font, $white, $rectF, $sf)
    $g.Dispose()
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

New-Icon 192 (Join-Path $dir 'icon-192.png')
New-Icon 512 (Join-Path $dir 'icon-512.png')
New-Icon 180 (Join-Path $dir 'icon-180.png')
New-Icon 512 (Join-Path $dir 'icon-512-maskable.png') $true
Write-Output ('icons done: ' + ((Get-ChildItem $dir).Name -join ', '))
