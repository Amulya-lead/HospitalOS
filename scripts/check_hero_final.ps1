Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-final.jpg").Path)
Write-Host "hospitalos-hero-final.jpg resolution:" $b.Width "x" $b.Height
# Check pixel at (512, 270)
$cCenter = $b.GetPixel([int]($b.Width * 0.5), [int]($b.Height * 0.4))
Write-Host "Center pixel: RGB($($cCenter.R), $($cCenter.G), $($cCenter.B))"
$b.Dispose()
