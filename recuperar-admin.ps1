$ErrorActionPreference = 'Stop'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Set-Location -LiteralPath $PSScriptRoot
Write-Host 'Chipz.IA - Recuperacao LOCAL do administrador'
Write-Host 'Feche o servidor Chipz antes de continuar. Nenhum projeto sera apagado.'
$email = Read-Host 'E-mail da conta administrativa'
if ((Read-Host 'Digite RECUPERAR para confirmar') -cne 'RECUPERAR') { Write-Host 'Cancelado.'; exit 1 }
$a = Read-Host 'Nova senha (12 a 128 caracteres)' -AsSecureString
$b = Read-Host 'Repita a nova senha' -AsSecureString
$p1 = [IntPtr]::Zero
$p2 = [IntPtr]::Zero
try {
    $p1 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($a)
    $p2 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($b)
    $pa = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p1)
    $pb = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p2)
    if ($pa -cne $pb) { throw 'As senhas nao coincidem.' }
    if ($pa.Length -lt 12 -or $pa.Length -gt 128) { throw 'A senha precisa ter de 12 a 128 caracteres.' }
    $payload = @{ email = $email; password = $pa; confirmed = $true } | ConvertTo-Json -Compress
    $payload | & node.exe (Join-Path $PSScriptRoot 'recover-admin.mjs')
    $result = $LASTEXITCODE
} catch {
    Write-Host 'Recuperacao nao concluida.' -ForegroundColor Red
    if ($_.Exception.Message -like 'As senhas*' -or $_.Exception.Message -like 'A senha precisa*') { Write-Host $_.Exception.Message }
    $result = 1
} finally {
    if ($p1 -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p1) }
    if ($p2 -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p2) }
    $pa = $null; $pb = $null; $payload = $null
    $a.Dispose(); $b.Dispose()
}
exit $result
