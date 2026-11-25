Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)

Write-Host "Sampling above pills (y=775):"
for ($x = 600; $x -le 1450; $x += 100) {
    $c = $b.GetPixel($x, 775)
    Write-Host ("x={0}: R={1}, G={2}, B={3}" -f $x, $c.R, $c.G, $c.B)
}

Write-Host "Sampling below pills (y=860):"
for ($x = 600; $x -le 1450; $x += 100) {
    $c = $b.GetPixel($x, 860)
    Write-Host ("x={0}: R={1}, G={2}, B={3}" -f $x, $c.R, $c.G, $c.B)
}

$b.Dispose()
