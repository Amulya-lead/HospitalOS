Add-Type -AssemblyName System.Drawing
$images = @('hospital-clean-feathered.png', 'doctor-clean-feathered.png', 'landing-hospital-building.png', 'landing-doctor-tablet.png')
foreach ($imgName in $images) {
    $p = "public\images\$imgName"
    $b = [System.Drawing.Bitmap]::FromFile($p)
    Write-Host "$imgName : $($b.Width)x$($b.Height), Format: $($b.PixelFormat), (10,10) Alpha: $($b.GetPixel(10,10).A)"
    $b.Dispose()
}
