Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)

for ($y = 750; $y -le 770; $y++) {
    $c = $b.GetPixel(1024, $y)
    Write-Host "At y=$y, x=1024: RGB($($c.R), $($c.G), $($c.B))"
}
$b.Dispose()
