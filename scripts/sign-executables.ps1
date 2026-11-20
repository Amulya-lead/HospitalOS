$certName = "HospitalOS Platform"
$cert = Get-ChildItem -Path Cert:\CurrentUser\My | Where-Object { $_.Subject -match "HospitalOS" } | Select-Object -First 1

if (-not $cert) {
    Write-Output "Generating HospitalOS Authenticode signing certificate..."
    $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject "CN=HospitalOS Platform" -CertStoreLocation "Cert:\CurrentUser\My" -FriendlyName "HospitalOS Code Signing" -NotAfter (Get-Date).AddYears(5)
}

if ($cert) {
    try {
        $rootStore = New-Object System.Security.Cryptography.X509Certificates.X509Store("Root", "CurrentUser")
        $rootStore.Open("ReadWrite")
        $rootStore.Add($cert)
        $rootStore.Close()
    } catch {}

    try {
        $pubStore = New-Object System.Security.Cryptography.X509Certificates.X509Store("TrustedPublisher", "CurrentUser")
        $pubStore.Open("ReadWrite")
        $pubStore.Add($cert)
        $pubStore.Close()
    } catch {}

    Write-Output "Signing executables with certificate: $($cert.Thumbprint)..."

    $filesToSign = @(
        "release\win-unpacked\HospitalOS.exe",
        "release\HospitalOS-Portable-1.0.0.exe",
        "HospitalOS.exe"
    )

    foreach ($f in $filesToSign) {
        if (Test-Path $f) {
            Unblock-File -Path $f
            $sig = Set-AuthenticodeSignature -Certificate $cert -FilePath $f
            Write-Output "Signed: $f Status: $($sig.Status)"
        }
    }
} else {
    Write-Output "Failed to obtain certificate."
}
