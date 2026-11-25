Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-hero-pristine-2k.png").Path)
Write-Host "Width:" $b.Width "Height:" $b.Height
# Let's search for green text or pill borders in the bottom half
for ($y = 700; $y -lt 1000; $y += 20) {
    $line = ""
    for ($x = 600; $x -lt 1500; $x += 100) {
        $c = $b.GetPixel($x, $y)
        $line += "($x,$y):$($c.R),$($c.G),$($c.B) "
    }
    Write-Host $line
}
$b.Dispose()
