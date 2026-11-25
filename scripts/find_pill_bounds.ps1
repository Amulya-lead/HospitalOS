Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)

# Check vertical bounds where pills are white (R > 250, G > 250, B > 250)
$minY = 9999
$maxY = 0
$minX = 9999
$maxX = 0

for ($y = 770; $y -lt 870; $y++) {
    for ($x = 550; $x -lt 1500; $x++) {
        $c = $b.GetPixel($x, $y)
        # Pills are pure white or near white cards with dark borders
        if ($c.R -gt 250 -and $c.G -gt 250 -and $c.B -gt 250) {
            if ($y -lt $minY) { $minY = $y }
            if ($y -gt $maxY) { $maxY = $y }
            if ($x -lt $minX) { $minX = $x }
            if ($x -gt $maxX) { $maxX = $x }
        }
    }
}

Write-Host ("Pills bounding box: X=[{0}..{1}] (width {2}), Y=[{3}..{4}] (height {5})" -f $minX, $maxX, ($maxX-$minX), $minY, $maxY, ($maxY-$minY))
$b.Dispose()
