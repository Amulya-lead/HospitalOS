Add-Type -AssemblyName System.Drawing

$srcPath = (Resolve-Path "public\images\hospitalos-hero-final.jpg").Path
$src = [System.Drawing.Bitmap]::FromFile($srcPath)
$bmp = New-Object System.Drawing.Bitmap($src)
$src.Dispose()

Write-Host "Source image size: $($bmp.Width) x $($bmp.Height)"

# 1. Inpaint pills in the 1024x538 source
$topY = 390
$botY = 432
$hSpan = $botY - $topY
$startX = 295
$endX = 725

for ($x = $startX; $x -le $endX; $x++) {
    $cTop = $bmp.GetPixel($x, $topY)
    $cBot = $bmp.GetPixel($x, $botY)
    
    for ($y = $topY + 1; $y -lt $botY; $y++) {
        $t = ($y - $topY) / [double]$hSpan
        $s = $t * $t * (3.0 - 2.0 * $t)
        
        $r = [int][math]::Round((1.0 - $s) * $cTop.R + $s * $cBot.R)
        $g = [int][math]::Round((1.0 - $s) * $cTop.G + $s * $cBot.G)
        $b = [int][math]::Round((1.0 - $s) * $cTop.B + $s * $cBot.B)
        
        $r = [math]::Max(0, [math]::Min(255, $r))
        $g = [math]::Max(0, [math]::Min(255, $g))
        $b = [math]::Max(0, [math]::Min(255, $b))
        
        $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $r, $g, $b))
    }
}

# Apply 3-pass feather blur across inpainted zone for seamless melting
for ($pass = 0; $pass -lt 3; $pass++) {
    $temp = $bmp.Clone()
    for ($x = $startX + 1; $x -le $endX - 1; $x++) {
        for ($y = $topY + 1; $y -lt $botY - 1; $y++) {
            $sumR = 0; $sumG = 0; $sumB = 0; $cnt = 0
            for ($dx = -1; $dx -le 1; $dx++) {
                for ($dy = -1; $dy -le 1; $dy++) {
                    $c = $temp.GetPixel($x + $dx, $y + $dy)
                    $sumR += $c.R; $sumG += $c.G; $sumB += $c.B; $cnt++
                }
            }
            $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, [int]($sumR / $cnt), [int]($sumG / $cnt), [int]($sumB / $cnt)))
        }
    }
    $temp.Dispose()
}

# 2. High-Quality 2K Bicubic Upscaling (2048 x 1076)
$outWidth = 2048
$outHeight = 1076
$targetBmp = New-Object System.Drawing.Bitmap($outWidth, $outHeight, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($targetBmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

$rect = New-Object System.Drawing.Rectangle(0, 0, $outWidth, $outHeight)
$g.DrawImage($bmp, $rect)
$g.Dispose()
$bmp.Dispose()

# 3. Save to public and dist
$outPublic = "public\images\hospitalos-hero-flawless.png"
$outDist = "dist\images\hospitalos-hero-flawless.png"
$targetBmp.Save($outPublic, [System.Drawing.Imaging.ImageFormat]::Png)
if (Test-Path "dist\images") {
    $targetBmp.Save($outDist, [System.Drawing.Imaging.ImageFormat]::Png)
}
$targetBmp.Dispose()

Write-Host "SUCCESS: Generated flawless 2K master plate at $outPublic"
