Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-backdrop-4k-clean.png").Path)

# Check card at top-left: x=300, y=300 (roughly 15% width, 28% height)
$x1 = [int]($b.Width * 0.15)
$y1 = [int]($b.Height * 0.28)
$c1 = $b.GetPixel($x1, $y1)
Write-Host "Card 1 (Better Care) location: RGB($($c1.R), $($c1.G), $($c1.B))"

# Check card at right: x=1650, y=300 (roughly 80% width, 28% height)
$x2 = [int]($b.Width * 0.8)
$y2 = [int]($b.Height * 0.28)
$c2 = $b.GetPixel($x2, $y2)
Write-Host "Card 2 (Connected Hospitals) location: RGB($($c2.R), $($c2.G), $($c2.B))"

$b.Dispose()
