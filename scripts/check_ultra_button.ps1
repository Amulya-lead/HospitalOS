Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-ultra-hd.png").Path)

for ($y = 730; $y -le 770; $y += 5) {
    $c = $b.GetPixel(1024, $y)
    Write-Host "ultra-hd at y=$y, x=1024: RGB($($c.R), $($c.G), $($c.B))"
}
$b.Dispose()
