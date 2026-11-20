$exe = (Resolve-Path 'release\win-unpacked\HospitalOS.exe').Path
Write-Output "Testing executable at: $exe"
$proc = Start-Process -FilePath $exe -ArgumentList '--enable-logging' -PassThru
Start-Sleep -Seconds 4

$p = Get-Process -Id $proc.Id -ErrorAction SilentlyContinue
if ($p) {
    Write-Output "SUCCESS: HospitalOS is running! Process ID: $($p.Id), WorkingSet: $($p.WorkingSet64) bytes"
    Stop-Process -Id $proc.Id -Force
    Write-Output "Closed test process."
} else {
    Write-Output "FAILED: HospitalOS exited immediately! ExitCode: $($proc.ExitCode)"
}
