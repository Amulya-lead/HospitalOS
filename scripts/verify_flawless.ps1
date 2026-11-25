Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-flawless.png").Path)

$pillDark = 0
for ($y = 790; $y -le 860; $y += 2) {
    for ($x = 600; $x -le 1450; $x += 2) {
        $c = $b.GetPixel($x, $y)
        # Check if text or pill outline exists
        if ($c.R -lt 100 -and $c.G -lt 140 -and $c.B -lt 100) {
            $pillDark++
        }
    }
}
Write-Host "Pill residue in flawless plate:" $pillDark
$b.Dispose()
