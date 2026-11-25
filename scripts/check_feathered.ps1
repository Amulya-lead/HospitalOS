Add-Type -AssemblyName System.Drawing

$h = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\hospital-clean-feathered.png").Path)
$d = [System.Drawing.Bitmap]::FromFile((Resolve-Path "public\images\doctor-clean-feathered.png").Path)

Write-Host "Hospital format: $($h.PixelFormat)"
Write-Host "Doctor format: $($d.PixelFormat)"

# Check if transparent pixels exist in corner (0,0)
$c1 = $h.GetPixel(0, 0)
$c2 = $d.GetPixel(0, 0)
Write-Host "Hospital (0,0) alpha: $($c1.A)"
Write-Host "Doctor (0,0) alpha: $($c2.A)"

$h.Dispose()
$d.Dispose()
