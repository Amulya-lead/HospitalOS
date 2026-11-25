Add-Type -AssemblyName System.Drawing
$b = [System.Drawing.Bitmap]::FromFile("C:\Users\pc\.gemini\antigravity\brain\c9235e66-4d3f-47e2-9868-b2eed7adaa5e\.user_uploaded\media_1795345143527_e92d1d24.jpg")
Write-Host "Request 7 crop size:" $b.Width "x" $b.Height
$b.Dispose()
$b6 = [System.Drawing.Bitmap]::FromFile("C:\Users\pc\.gemini\antigravity\brain\c9235e66-4d3f-47e2-9868-b2eed7adaa5e\.user_uploaded\media_1795344717864_01f9fa4f.jpg")
Write-Host "Request 6 crop size:" $b6.Width "x" $b6.Height
$b6.Dispose()
