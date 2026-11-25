Add-Type -AssemblyName System.Drawing

$src = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)
$bmp = New-Object System.Drawing.Bitmap($src)
$src.Dispose()

$topY = 791
$botY = 855
$height = $botY - $topY

$startX = 590
$endX = 1455

# Vertical smooth interpolation with slight horizontal sampling
for ($x = $startX; $x -le $endX; $x++) {
    $topColor = $bmp.GetPixel($x, $topY)
    $botColor = $bmp.GetPixel($x, $botY)
    
    for ($y = $topY + 1; $y -lt $botY; $y++) {
        $t = ($y - $topY) / [double]$height
        # Smooth hermite s-curve: 3*t^2 - 2*t^3
        $smoothT = $t * $t * (3.0 - 2.0 * $t)
        
        $r = [int][math]::Round((1.0 - $smoothT) * $topColor.R + $smoothT * $botColor.R)
        $g = [int][math]::Round((1.0 - $smoothT) * $topColor.G + $smoothT * $botColor.G)
        $b = [int][math]::Round((1.0 - $smoothT) * $topColor.B + $smoothT * $botColor.B)
        
        # Clamp 0..255
        $r = [math]::Max(0, [math]::Min(255, $r))
        $g = [math]::Max(0, [math]::Min(255, $g))
        $b = [math]::Max(0, [math]::Min(255, $b))
        
        $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, $r, $g, $b))
    }
}

# Apply a delicate 3x3 box blur across the inpainted region to seamlessly melt texture grains
for ($pass = 0; $pass -lt 2; $pass++) {
    $temp = $bmp.Clone()
    for ($x = $startX; $x -le $endX; $x++) {
        for ($y = $topY + 1; $y -lt $botY; $y++) {
            $sumR = 0; $sumG = 0; $sumB = 0; $count = 0
            for ($dx = -2; $dx -le 2; $dx++) {
                for ($dy = -1; $dy -le 1; $dy++) {
                    $c = $temp.GetPixel($x + $dx, $y + $dy)
                    $sumR += $c.R
                    $sumG += $c.G
                    $sumB += $c.B
                    $count++
                }
            }
            $bmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(255, [int]($sumR / $count), [int]($sumG / $count), [int]($sumB / $count)))
        }
    }
    $temp.Dispose()
}

# Save test crop
$rect = New-Object System.Drawing.Rectangle(550, 750, 950, 150)
$crop = $bmp.Clone($rect, $bmp.PixelFormat)
$crop.Save("C:\Users\pc\.gemini\antigravity\brain\c9235e66-4d3f-47e2-9868-b2eed7adaa5e\scratch\inpainted_pills_crop.png")
$crop.Dispose()

# Save modified full bitmap to scratch
$bmp.Save("C:\Users\pc\.gemini\antigravity\brain\c9235e66-4d3f-47e2-9868-b2eed7adaa5e\scratch\hero_pristine_clean.png", [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()

Write-Host "Inpainting complete and saved to scratch"
