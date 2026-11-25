Add-Type -AssemblyName System.Drawing

function Get-SubjectBox($path) {
    $b = [System.Drawing.Bitmap]::FromFile($path)
    $minX = $b.Width; $maxX = 0; $minY = $b.Height; $maxY = 0
    for ($y = 0; $y -lt $b.Height; $y += 4) {
        for ($x = 0; $x -lt $b.Width; $x += 4) {
            $a = $b.GetPixel($x, $y).A
            if ($a -gt 25) {
                if ($x -lt $minX) { $minX = $x }
                if ($x -gt $maxX) { $maxX = $x }
                if ($y -lt $minY) { $minY = $y }
                if ($y -gt $maxY) { $maxY = $y }
            }
        }
    }
    $b.Dispose()
    Write-Host "$path BBox: ($minX, $minY) to ($maxX, $maxY)"
}

Get-SubjectBox "public\images\hospital-clean-feathered.png"
Get-SubjectBox "public\images\doctor-clean-feathered.png"
