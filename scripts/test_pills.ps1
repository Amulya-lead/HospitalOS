Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)
# Check around x=650 to x=800, y=820
$whiteCount = 0
for ($x = 600; $x -le 1400; $x += 10) {
    for ($y = 800; $y -le 840; $y += 5) {
        $c = $b.GetPixel($x, $y)
        # If pill is there, pills are bright white with dark green text
        if ($c.R -gt 245 -and $c.G -gt 245 -and $c.B -gt 245) {
            $whiteCount++
        }
    }
}
Write-Host "Bright white pixels in pill region:" $whiteCount
$b.Dispose()
