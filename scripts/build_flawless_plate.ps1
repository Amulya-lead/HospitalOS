Add-Type -AssemblyName System.Drawing

$srcPath = (Resolve-Path "public\images\hospitalos-hero-ultra-hd.png").Path
$src = [System.Drawing.Bitmap]::FromFile($srcPath)
$bmp = New-Object System.Drawing.Bitmap($src)
$src.Dispose()

Write-Host "Creating flawless plate from: $($bmp.Width) x $($bmp.Height)..."

# ==============================================================================
# 1. CLEAN PILLS WITH PURE CLEAN FLOOR INTERPOLATION (y=780 to y=860, x=560 to x=1480)
# ==============================================================================
Write-Host "1. Inpainting pills with clean porcelain floor texture..."
$topY = 780
$botY = 860
$hSpan = $botY - $topY
$startX = 560
$endX = 1480

for ($x = $startX; $x -le $endX; $x++) {
    $cTop = $bmp.GetPixel($x, $topY)
    $cBot = $bmp.GetPixel($x, $botY)
    
    for ($y = $topY + 1; $y -lt $botY; $y++) {
        $t = ($y - $topY) / [double]$hSpan
        # Smooth Hermite S-Curve: 3*t^2 - 2*t^3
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

# Apply 5-point feather blur on the floor inpaint region for seamless texture
for ($pass = 0; $pass -lt 2; $pass++) {
    $temp = $bmp.Clone()
    for ($x = $startX + 2; $x -le $endX - 2; $x++) {
        for ($y = $topY + 2; $y -lt $botY - 2; $y++) {
            $sumR = 0; $sumG = 0; $sumB = 0; $cnt = 0
            for ($dx = -2; $dx -le 2; $dx++) {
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

# ==============================================================================
# 2. PURGE GREEN SWIRL AROUND CENTER LOGO CARD (y=90 to 300, x=850 to 1200)
# ==============================================================================
Write-Host "2. Purging murky green swirl around center logo card..."
$swirlTop = 90
$swirlBot = 300
$swirlLeft = 850
$swirlRight = 1200

# The card boundary is x in [958..1090], y in [124..246]
for ($y = $swirlTop; $y -le $swirlBot; $y++) {
    for ($x = $swirlLeft; $x -le $swirlRight; $x++) {
        $inCard = ($x -ge 958 -and $x -le 1090 -and $y -ge 124 -and $y -le 246)
        if (-not $inCard) {
            $c = $bmp.GetPixel($x, $y)
            $isSwirl = ($c.G -gt 210 -and ($c.G - $c.R) -gt 15)
            
            if ($isSwirl) {
                # Sample clean background horizontally
                $cLeft = $bmp.GetPixel($swirlLeft - 10, $y)
                $cRight = $bmp.GetPixel($swirlRight + 10, $y)
                $u = ($x - $swirlLeft) / [double]($swirlRight - $swirlLeft)
                $smoothU = $u * $u * (3.0 - 2.0 * $u)
                
                $r = [int][math]::Round((1.0 - $smoothU) * $cLeft.R + $smoothU * $cRight.R)
                $g = [int][math]::Round((1.0 - $smoothU) * $cLeft.G + $smoothU * $cRight.G)
                $b = [int][math]::Round((1.0 - $smoothU) * $cLeft.B + $smoothU * $cRight.B)
                
                $r = [math]::Max(0, [math]::Min(255, $r))
                $g = [math]::Max(0, [math]::Min(255, $g))
                $b = [math]::Max(0, [math]::Min(255, $b))
                
                $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $r, $g, $b))
            }
        }
    }
}

# ==============================================================================
# 3. SAVE REFINED FLAWLESS MASTER PLATES
# ==============================================================================
Write-Host "3. Saving refined 2K master plate..."
$outPublic = "public\images\hospitalos-hero-pristine-2k.png"
$outDist = "dist\images\hospitalos-hero-pristine-2k.png"

$bmp.Save($outPublic, [System.Drawing.Imaging.ImageFormat]::Png)
if (Test-Path "dist\images") {
    $bmp.Save($outDist, [System.Drawing.Imaging.ImageFormat]::Png)
}
$bmp.Dispose()

Write-Host "SUCCESS: Flawless smooth 2K plate saved to $outPublic and $outDist."
