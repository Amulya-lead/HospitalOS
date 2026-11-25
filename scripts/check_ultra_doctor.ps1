Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-ultra-hd.png").Path)

# Sample doctor at x=1800, y=500
$c = $b.GetPixel(1800, 500)
Write-Host "Doctor at (1800, 500): RGB($($c.R), $($c.G), $($c.B))"
# Check doctor head area: x=1800, y=200
$cHead = $b.GetPixel(1800, 200)
Write-Host "Doctor at (1800, 200): RGB($($cHead.R), $($cHead.G), $($cHead.B))"

$b.Dispose()
