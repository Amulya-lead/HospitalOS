Add-Type -AssemblyName System.Drawing

$files = @("public\images\landing-atrium-bg.jpg", "public\images\hospital-clean-feathered.png", "public\images\doctor-clean-feathered.png", "public\images\hospitalos-backdrop-pristine.png")

foreach ($f in $files) {
    if (Test-Path $f) {
        $b = [System.Drawing.Bitmap]::FromFile((Resolve-Path $f).Path)
        Write-Host "$f ($($b.Width)x$($b.Height))"
        $b.Dispose()
    }
}
