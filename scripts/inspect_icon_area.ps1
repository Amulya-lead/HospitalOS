Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)

# The icon is at x=980 to 1068, y=140 to 240
# Around the icon, from x=850 to 1200, y=140 to 260, there are greenish swirl rings.
# Outside the icon itself, what are the background pixels?
# Let's sample the clean background at x=800, y=200 and x=1250, y=200
$bgLeft = $b.GetPixel(800, 200)
$bgRight = $b.GetPixel(1250, 200)
Write-Host "Clean BG left (800, 200): RGB($($bgLeft.R), $($bgLeft.G), $($bgLeft.B))"
Write-Host "Clean BG right (1250, 200): RGB($($bgRight.R), $($bgRight.G), $($bgRight.B))"

# Check icon bounds
Write-Host "Sampling icon at (1024, 185):"
$cIcon = $b.GetPixel(1024, 185)
Write-Host "Icon pixel: RGB($($cIcon.R), $($cIcon.G), $($cIcon.B))"

$b.Dispose()
