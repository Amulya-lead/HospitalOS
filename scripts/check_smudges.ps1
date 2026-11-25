Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)

Write-Host "--- Swirl above logo (y=160 to 260, x=900 to 1150) ---"
# Check if there are dirty greenish rings around the cube icon
$dirtyPixelCount = 0
for ($y = 160; $y -le 280; $y += 5) {
    for ($x = 900; $x -le 1150; $x += 5) {
        $c = $b.GetPixel($x, $y)
        # Check for murky green/gray/yellowish smudge: G is higher than R and B, but not pure white or pure green
        if ($c.G -gt 210 -and $c.G -lt 245 -and ($c.G - $c.R) -gt 15) {
            $dirtyPixelCount++
        }
    }
}
Write-Host "Murky green swirl/halo pixels count:" $dirtyPixelCount

Write-Host "--- Behind Login button (y=650 to 750, x=800 to 1250) ---"
$haloCount = 0
for ($y = 650; $y -le 750; $y += 5) {
    for ($x = 750; $x -le 1300; $x += 5) {
        $c = $b.GetPixel($x, $y)
        # Check for glowing neon green halo around login
        if ($c.G -gt 200 -and $c.R -lt 180 -and $c.B -lt 190) {
            $haloCount++
        }
    }
}
Write-Host "Neon green halo pixels around login:" $haloCount

$b.Dispose()
