$stage = "release\staging"
if (Test-Path $stage) {
    Remove-Item -Recurse -Force $stage
}
New-Item -ItemType Directory -Force -Path $stage | Out-Null
Copy-Item -Recurse -Force dist "$stage\dist"
Copy-Item -Recurse -Force electron "$stage\electron"
if (Test-Path data) { Copy-Item -Recurse -Force data "$stage\data" }
Copy-Item -Force package.json "$stage\package.json"
npx asar pack $stage release\win-unpacked\resources\app.asar
Remove-Item -Recurse -Force $stage
Write-Output "ASAR_PACK_SUCCESS"
