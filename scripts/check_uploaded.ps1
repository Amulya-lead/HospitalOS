Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile("C:\Users\pc\.gemini\antigravity\brain\c9235e66-4d3f-47e2-9868-b2eed7adaa5e\.user_uploaded\media_1795373734947_01183444.jpg")
Write-Host "Uploaded Image Resolution:" $b.Width "x" $b.Height
# Check if title bar exists at top
$titleBarColor = $b.GetPixel([int]($b.Width / 2), 10)
Write-Host "Titlebar pixel:" $titleBarColor.R $titleBarColor.G $titleBarColor.B
$b.Dispose()
