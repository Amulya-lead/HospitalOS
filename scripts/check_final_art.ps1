Add-Type -AssemblyName System.Drawing

$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-final.jpg").Path)

$c1 = $b.GetPixel(50, 50)
$c2 = $b.GetPixel(150, 350)
$c3 = $b.GetPixel(900, 350)
$c4 = $b.GetPixel(512, 200)
$c5 = $b.GetPixel(512, 355)

Write-Host "Top-left wave: RGB($($c1.R), $($c1.G), $($c1.B))"
Write-Host "Building: RGB($($c2.R), $($c2.G), $($c2.B))"
Write-Host "Doctor: RGB($($c3.R), $($c3.G), $($c3.B))"
Write-Host "Center title: RGB($($c4.R), $($c4.G), $($c4.B))"
Write-Host "Login button: RGB($($c5.R), $($c5.G), $($c5.B))"

$b.Dispose()
