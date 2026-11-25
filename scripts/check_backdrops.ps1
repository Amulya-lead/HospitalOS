Add-Type -AssemblyName System.Drawing

$files = @("public\images\hospitalos-backdrop-4k-clean.png", "public\images\hospitalos-backdrop-pristine.png", "public\images\backdrop-inpainted-test.png")

foreach ($f in $files) {
    if (Test-Path $f) {
        $b = [System.Drawing.Bitmap]::FromFile((Resolve-Path $f).Path)
        # Check center where text would be (1024, 380) and (1024, 700)
        $c1 = $b.GetPixel([int]($b.Width * 0.5), [int]($b.Height * 0.38))
        $c2 = $b.GetPixel([int]($b.Width * 0.5), [int]($b.Height * 0.67))
        Write-Host "$f ($($b.Width)x$($b.Height)):"
        Write-Host "  Center text region: RGB($($c1.R), $($c1.G), $($c1.B))"
        Write-Host "  Button region: RGB($($c2.R), $($c2.G), $($c2.B))"
        $b.Dispose()
    }
}
