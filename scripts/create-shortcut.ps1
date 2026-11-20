$sh = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$batPath = (Resolve-Path 'Launch-HospitalOS.bat').Path
$workDir = (Get-Location).Path
$icon = (Resolve-Path 'build\icon.ico').Path

# 1. Shortcut in workspace root
$workspaceLnk = $sh.CreateShortcut((Join-Path $workDir 'HospitalOS.lnk'))
$workspaceLnk.TargetPath = $batPath
$workspaceLnk.WorkingDirectory = $workDir
$workspaceLnk.IconLocation = $icon
$workspaceLnk.Description = 'HospitalOS Clinical & Administrative Operating System'
$workspaceLnk.Save()

# 2. Shortcut directly on Windows Desktop
try {
    $desktopLnk = $sh.CreateShortcut((Join-Path $desktop 'HospitalOS.lnk'))
    $desktopLnk.TargetPath = $batPath
    $desktopLnk.WorkingDirectory = $workDir
    $desktopLnk.IconLocation = $icon
    $desktopLnk.Description = 'HospitalOS Clinical & Administrative Operating System'
    $desktopLnk.Save()
    Write-Output "Created shortcut on Windows Desktop: $desktop\HospitalOS.lnk"
} catch {
    Write-Output "Note: Could not write directly to Desktop ($($_.Exception.Message))"
}

Write-Output "HospitalOS.lnk updated to launch Launch-HospitalOS.bat"
