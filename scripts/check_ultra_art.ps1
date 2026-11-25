Add-Type -AssemblyName System.Drawing

$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-ultra-hd.png").Path)

# Check top-left wave
$c1 = $b.GetPixel(100, 100)
# Check building
$c2 = $b.GetPixel(300, 700)
# Check doctor
$c3 = $b.GetPixel(1800, 700)
# Check center title
$c4 = $b.GetPixel(1024, 400)
# Check login button
$c5 = $b.GetPixel(1024, 715)

Write-Host "Top-left wave: RGB($($c1.R), $($c1.G), $($c1.B))"
Write-Host "Building: RGB($($c2.R), $($c2.G), $($c2.B))"
Write-Host "Doctor: RGB($($c3.R), $($c3.G), $($c3.B))"
Write-Host "Center title: RGB($($c4.R), $($c4.G), $($c4.B))"
Write-Host "Login button: RGB($($c5.R), $($c5.G), $($c5.B))"

$b.Dispose()
