Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-backdrop-4k-clean.png").Path)

# Check text at bottom right: y=750..880, x=1600..1950
$darkCard3 = 0
for ($y = 750; $y -le 880; $y += 2) {
    for ($x = 1600; $x -le 1950; $x += 2) {
        $c = $b.GetPixel($x, $y)
        if ($c.R -lt 50 -and $c.G -lt 50 -and $c.B -lt 50) {
            $darkCard3++
        }
    }
}
Write-Host "Dark text pixels at bottom right:" $darkCard3
$b.Dispose()
