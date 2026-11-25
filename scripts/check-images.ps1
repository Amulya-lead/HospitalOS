Add-Type -AssemblyName System.Drawing
$names = @('landing-hospital-building.png', 'landing-doctor-tablet.png', 'hospital-clean-feathered.png', 'doctor-clean-feathered.png', 'hospital-building-hq.jpg', 'doctor-tablet-hq.jpg', 'hospital-hero.jpg', 'hospital-network-hero.jpg')
foreach ($name in $names) {
    $p = Join-Path 'public\images' $name
    if (Test-Path $p) {
        $img = [System.Drawing.Image]::FromFile($p)
        Write-Host "$name : $($img.Width) x $($img.Height) px"
        $img.Dispose()
    }
}
