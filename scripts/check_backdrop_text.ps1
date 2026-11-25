Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-backdrop-4k-clean.png").Path)

# Check for dark text in center (x from 600 to 1400, y from 300 to 800)
$darkPixels = 0
for ($y = 300; $y -le 800; $y += 5) {
    for ($x = 600; $x -le 1400; $x += 5) {
        $c = $b.GetPixel($x, $y)
        if ($c.R -lt 100 -and $c.G -lt 100 -and $c.B -lt 100) {
            $darkPixels++
        }
    }
}
Write-Host "Dark text pixels in center of hospitalos-backdrop-4k-clean.png:" $darkPixels
$b.Dispose()
