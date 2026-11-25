Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospitalos-backdrop-4k-clean.png").Path)

# Check card 1 area (x from 200 to 500, y from 250 to 380)
$card1Dark = 0
for ($y = 250; $y -le 380; $y += 5) {
    for ($x = 200; $x -le 500; $x += 5) {
        $c = $b.GetPixel($x, $y)
        if ($c.R -lt 100 -and $c.G -lt 100 -and $c.B -lt 100) {
            $card1Dark++
        }
    }
}
Write-Host "Dark pixels in Card 1 area:" $card1Dark

# Check Card 2 area (x from 1500 to 1850, y from 250 to 380)
$card2Dark = 0
for ($y = 250; $y -le 380; $y += 5) {
    for ($x = 1500; $x -le 1850; $x += 5) {
        $c = $b.GetPixel($x, $y)
        if ($c.R -lt 100 -and $c.G -lt 100 -and $c.B -lt 100) {
            $card2Dark++
        }
    }
}
Write-Host "Dark pixels in Card 2 area:" $card2Dark

$b.Dispose()
