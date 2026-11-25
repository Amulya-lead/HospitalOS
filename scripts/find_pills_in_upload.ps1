Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile("C:\Users\pc\.gemini\antigravity\brain\c9235e66-4d3f-47e2-9868-b2eed7adaa5e\.user_uploaded\media_1795373734947_01183444.jpg")
Write-Host "Uploaded Image width:" $b.Width "height:" $b.Height

# Search for the green text of the pills in the uploaded image
# "Autonomous Inpatient Care" text color is dark emerald (R < 30, G > 70, B < 60)
for ($y = 350; $y -lt 480; $y += 5) {
    for ($x = 300; $x -lt 700; $x += 10) {
        $c = $b.GetPixel($x, $y)
        if ($c.G -gt 80 -and $c.R -lt 40 -and $c.B -lt 60) {
            Write-Host "Found green text pixel in uploaded image at y=$y, x=$x (RGB: $($c.R),$($c.G),$($c.B))"
            break
        }
    }
}
$b.Dispose()
