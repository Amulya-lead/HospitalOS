Add-Type -AssemblyName System.Drawing

$files = Get-ChildItem "public\images\" -Filter "*.png"

foreach ($f in $files) {
    $b = [System.Drawing.Bitmap]::FromFile($f.FullName)
    Write-Host "$($f.Name): $($b.Width) x $($b.Height)"
    $b.Dispose()
}
