Add-Type -AssemblyName System.Drawing

$files = @(
    "public\images\hospitalos-hero-pristine-2k.png",
    "public\images\hospitalos-backdrop-4k-clean.png",
    "public\images\hospitalos-hero-ultra-hd.png",
    "public\images\hospitalos-hero-sage-2k.png"
)

foreach ($f in $files) {
    if (Test-Path $f) {
        $b = [System.Drawing.Bitmap]::FromFile((Resolve-Path $f).Path)
        Write-Host "File: $f"
        Write-Host "  Size: $($b.Width) x $($b.Height)"
        # Sample around center text "HospitalOS" at (1024, 380)
        $cCenter = $b.GetPixel(1024, 380)
        Write-Host "  Pixel at (1024, 380): RGB($($cCenter.R), $($cCenter.G), $($cCenter.B))"
        # Sample background at (1024, 250)
        $cBg = $b.GetPixel(1024, 250)
        Write-Host "  Pixel at (1024, 250): RGB($($cBg.R), $($cBg.G), $($cBg.B))"
        $b.Dispose()
    }
}
