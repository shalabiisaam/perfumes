param(
  [string]$InputDir = "E:\nafhat-perfumes\assets\photos",
  [string]$OutDir   = "E:\nafhat-perfumes\assets\processed\photos",
  [int]$Sample = 0,
  [switch]$Thumbs
)

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }

$CW = 1200
$CH = 1500
if ($Thumbs) { $CW = 600; $CH = 750 }

$files = Get-ChildItem -Path $InputDir -Filter *.jpg | Sort-Object Name
if ($Sample -gt 0) { $files = $files | Select-Object -First $Sample }

$gEnc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
        Where-Object { $_.MimeType -eq 'image/jpeg' } | Select-Object -First 1
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]90)

$done = 0
$fail = 0

foreach ($f in $files) {
  try {
    $src = [System.Drawing.Image]::FromFile($f.FullName)
    $orient = 1
    try {
      $p = $src.GetPropertyItem(0x0112)
      if ($p -and $p.Value -and $p.Value.Length -gt 0) { $orient = [int]$p.Value[0] }
    } catch { }

    # high-quality resample, honoring EXIF orientation
    $sw = $src.Width
    $sh = $src.Height
    if ($orient -eq 3 -or $orient -eq 4 -or $orient -eq 5 -or $orient -eq 6 -or $orient -eq 7 -or $orient -eq 8) {
      $t = $sw; $sw = $sh; $sh = $t
    }
    $tmp = New-Object System.Drawing.Bitmap $sw, $sh, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g0 = [System.Drawing.Graphics]::FromImage($tmp)
    $g0.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g0.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g0.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g0.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g0.Clear([System.Drawing.Color]::Transparent)
    $g0.DrawImage($src, 0, 0, $sw, $sh)
    $g0.Dispose(); $src.Dispose()

    # studio canvas
    $canvas = New-Object System.Drawing.Bitmap $CW, $CH, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($canvas)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    $top = [System.Drawing.Color]::FromArgb(36, 30, 26)
    $bot = [System.Drawing.Color]::FromArgb(60, 48, 38)
    $bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
      (New-Object System.Drawing.Rectangle 0, 0, $CW, $CH), $top, $bot, 90)
    $g.FillRectangle($bgBrush, (New-Object System.Drawing.Rectangle 0, 0, $CW, $CH))
    $bgBrush.Dispose()

    $glow = New-Object System.Drawing.Rectangle ($CW / 4), ($CH / 5), ($CW / 2), ($CH / 2)
    $glowBrush = New-Object System.Drawing.Drawing2D.RadialGradientBrush(
      $glow,
      [System.Drawing.Color]::FromArgb(40, 214, 170, 120),
      [System.Drawing.Color]::FromArgb(0, 214, 170, 120))
    $g.FillRectangle($glowBrush, $glow)
    $glowBrush.Dispose()

    $fade = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
      (New-Object System.Drawing.Rectangle 0, ($CH - 260), $CW, 260),
      [System.Drawing.Color]::FromArgb(0, 0, 0, 0),
      [System.Drawing.Color]::FromArgb(150, 12, 10, 8),
      90)
    $g.FillRectangle($fade, (New-Object System.Drawing.Rectangle 0, ($CH - 260), $CW, 260))
    $fade.Dispose()

    $maxW = [int]($CW * 0.74)
    $maxH = [int]($CH * 0.76)
    $scale = [Math]::Min($maxW / $tmp.Width, $maxH / $tmp.Height)
    $dw = [int][Math]::Round($tmp.Width * $scale)
    $dh = [int][Math]::Round($tmp.Height * $scale)
    $dx = [int](($CW - $dw) / 2)
    $dy = [int](($CH - $dh) / 2) - [int]($CH * 0.02)
    if ($dy -lt 0) { $dy = 0 }

    $dstRect = New-Object System.Drawing.Rectangle $dx, $dy, $dw, $dh
    $g.DrawImage($tmp, $dstRect, 0, 0, $tmp.Width, $tmp.Height, [System.Drawing.GraphicsUnit]::Pixel)

    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(90, 200, 160, 110)), 2
    $g.DrawRectangle($pen, 10, 10, ($CW - 21), ($CH - 21))
    $pen.Dispose()

    $g.Dispose()

    $out = Join-Path $OutDir $f.Name
    $canvas.Save($out, $gEnc, $ep)
    $canvas.Dispose(); $tmp.Dispose()
    $done++
  } catch {
    $fail++
    Write-Output ("FAIL: {0} :: {1}" -f $f.Name, $_.Exception.Message)
  }
}

Write-Output ("DONE processed={0} failed={1} thumbs={2}" -f $done, $fail, $Thumbs)
