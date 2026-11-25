Add-Type -AssemblyName System.Drawing
$b1 = [System.Drawing.Bitmap]::FromFile("C:\Users\pc\.gemini\antigravity\brain\c9235e66-4d3f-47e2-9868-b2eed7adaa5e\.user_uploaded\media_1795373734947_01183444.jpg")
$b2 = [System.Drawing.Bitmap]::FromFile("C:\Users\pc\.gemini\antigravity\brain\c9235e66-4d3f-47e2-9868-b2eed7adaa5e\.user_uploaded\media_1795344717864_01f9fa4f.jpg")

Write-Host "Image 1 size:" $b1.Width "x" $b1.Height
Write-Host "Image 2 size:" $b2.Width "x" $b2.Height

$diff = 0
for ($x = 0; $x -lt [math]::Min($b1.Width, $b2.Width); $x += 10) {
    for ($y = 0; $y -lt [math]::Min($b1.Height, $b2.Height); $y += 10) {
        $c1 = $b1.GetPixel($x, $y)
        $c2 = $b2.GetPixel($x, $y)
        if ([math]::Abs($c1.R - $c2.R) -gt 5 -or [math]::Abs($c1.G - $c2.G) -gt 5 -or [math]::Abs($c1.B - $c2.B) -gt 5) {
            $diff++
        }
    }
}
Write-Host "Differences count with request 6:" $diff
$b1.Dispose()
$b2.Dispose()
