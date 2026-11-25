Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-final.jpg").Path)

Write-Host "hospitalos-hero-final.jpg size: $($b.Width) x $($b.Height)"
# Search where the pills are in hospitalos-hero-final.jpg
for ($y = 380; $y -le 460; $y += 5) {
    for ($x = 300; $x -le 700; $x += 20) {
        $c = $b.GetPixel($x, $y)
        # Look for white pill card (R>245, G>245, B>245)
        if ($c.R -gt 245 -and $c.G -gt 245 -and $c.B -gt 245) {
            Write-Host "Found pill at x=$x, y=$y"
            break
        }
    }
}
$b.Dispose()
