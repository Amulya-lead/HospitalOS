Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)

$count = 0
for ($y = 770; $y -le 860; $y++) {
    for ($x = 600; $x -le 1450; $x++) {
        $c = $b.GetPixel($x, $y)
        # Check for green text or dark borders
        if ($c.G -lt 140 -and $c.R -lt 100 -and $c.B -lt 100) {
            $count++
        }
    }
}
Write-Host "Dark/green text pixels below login button (y=770..860):" $count
$b.Dispose()
