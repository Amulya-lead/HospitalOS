Add-Type -AssemblyName System.Drawing

$list = @(
    "hospitalos-hero-pristine-2k.png",
    "hospitalos-hero-ultra-hd.png",
    "hospitalos-hero-sage-2k.png",
    "hospitalos-hero-sage-luxury.png",
    "hospitalos-hero-final.jpg"
)

foreach ($name in $list) {
    $path = "public\images\$name"
    if (Test-Path $path) {
        $b = [System.Drawing.Bitmap]::FromFile((Resolve-Path $path).Path)
        # Check if text "HospitalOS" is in image: check dark pixels at (700, 380) where 'H' in HospitalOS would be
        $cText = $b.GetPixel([int]($b.Width * 0.35), [int]($b.Height * 0.35))
        # Check login button area
        $cBtn = $b.GetPixel([int]($b.Width * 0.5), [int]($b.Height * 0.67))
        # Check pills area
        $cPill = $b.GetPixel([int]($b.Width * 0.5), [int]($b.Height * 0.77))
        Write-Host "$name ($($b.Width)x$($b.Height)):"
        Write-Host "  Text region: RGB($($cText.R), $($cText.G), $($cText.B))"
        Write-Host "  Button region: RGB($($cBtn.R), $($cBtn.G), $($cBtn.B))"
        Write-Host "  Pill region: RGB($($cPill.R), $($cPill.G), $($cPill.B))"
        $b.Dispose()
    }
}
