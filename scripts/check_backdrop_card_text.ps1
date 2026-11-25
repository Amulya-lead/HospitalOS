Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-backdrop-4k-clean.png").Path)

# Check text in card 1 (Better Care): y=270..360, x=220..420
$darkCard1 = 0
for ($y = 270; $y -le 360; $y += 2) {
    for ($x = 220; $x -le 420; $x += 2) {
        $c = $b.GetPixel($x, $y)
        if ($c.R -lt 50 -and $c.G -lt 50 -and $c.B -lt 50) {
            $darkCard1++
        }
    }
}
Write-Host "Dark text pixels in Card 1 (Better Care):" $darkCard1

# Check text in Card 2 (Connected Hospitals): y=270..360, x=1550..1800
$darkCard2 = 0
for ($y = 270; $y -le 360; $y += 2) {
    for ($x = 1550; $x -le 1800; $x += 2) {
        $c = $b.GetPixel($x, $y)
        if ($c.R -lt 50 -and $c.G -lt 50 -and $c.B -lt 50) {
            $darkCard2++
        }
    }
}
Write-Host "Dark text pixels in Card 2 (Connected Hospitals):" $darkCard2

$b.Dispose()
