Add-Type -AssemblyName System.Drawing

$f1 = "public\images\hospitalos-hero-final.jpg"
$f2 = "public\images\hospitalos-hero-ultra-hd.png"

$b1 = [System.Drawing.Bitmap]::FromFile((Resolve-Path $f1).Path)
$b2 = [System.Drawing.Bitmap]::FromFile((Resolve-Path $f2).Path)

Write-Host "f1 (final.jpg): $($b1.Width) x $($b1.Height)"
Write-Host "f2 (ultra-hd.png): $($b2.Width) x $($b2.Height)"

$b1.Dispose()
$b2.Dispose()
