Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)

for ($y = 100; $y -le 300; $y += 10) {
    $line = "y=$($y): "
    for ($x = 920; $x -le 1130; $x += 20) {
        $c = $b.GetPixel($x, $y)
        if ($c.R -gt 245 -and $c.G -gt 245 -and $c.B -gt 245) {
            $line += "W "
        } elseif ($c.G -gt 210 -and ($c.G - $c.R) -gt 15) {
            $line += "S " # Smudge/swirl
        } else {
            $line += ". "
        }
    }
    Write-Host $line
}
$b.Dispose()
