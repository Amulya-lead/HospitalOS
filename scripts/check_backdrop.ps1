Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-backdrop-4k-clean.png").Path)

Write-Host "--- Checking hospitalos-backdrop-4k-clean.png ---"
Write-Host "Size: $($b.Width) x $($b.Height)"
# Check center area (1024, 380)
$c1 = $b.GetPixel(1024, 380)
Write-Host "Pixel at (1024, 380): RGB($($c1.R), $($c1.G), $($c1.B))"
$c2 = $b.GetPixel(1024, 200)
Write-Host "Pixel at (1024, 200): RGB($($c2.R), $($c2.G), $($c2.B))"
$b.Dispose()
