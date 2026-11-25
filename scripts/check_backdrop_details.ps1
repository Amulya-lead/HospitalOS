Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-backdrop-4k-clean.png").Path)

# Check left building area (x=200, y=500)
$cBuilding = $b.GetPixel(200, 500)
# Check right doctor area (x=1800, y=500)
$cDoctor = $b.GetPixel(1800, 500)
# Check center area (x=1024, y=400)
$cCenter = $b.GetPixel(1024, 400)
# Check top-left wave (x=100, y=100)
$cTopLeft = $b.GetPixel(100, 100)

Write-Host "Building region: RGB($($cBuilding.R), $($cBuilding.G), $($cBuilding.B))"
Write-Host "Doctor region: RGB($($cDoctor.R), $($cDoctor.G), $($cDoctor.B))"
Write-Host "Center region: RGB($($cCenter.R), $($cCenter.G), $($cCenter.B))"
Write-Host "Top-left wave: RGB($($cTopLeft.R), $($cTopLeft.G), $($cTopLeft.B))"
$b.Dispose()
