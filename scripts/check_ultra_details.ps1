Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-ultra-hd.png").Path)

Write-Host "Button center (1024, 700):"
$c = $b.GetPixel(1024, 700)
Write-Host "RGB($($c.R), $($c.G), $($c.B))"

# Check swirl in ultra-hd
$dirtyCount = 0
for ($y = 160; $y -le 280; $y += 5) {
    for ($x = 900; $x -le 1150; $x += 5) {
        $c = $b.GetPixel($x, $y)
        if ($c.G -gt 210 -and $c.G -lt 245 -and ($c.G - $c.R) -gt 15) {
            $dirtyCount++
        }
    }
}
Write-Host "Swirl in ultra-hd:" $dirtyCount
$b.Dispose()
