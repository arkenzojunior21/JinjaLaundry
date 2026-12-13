$ErrorActionPreference = 'Stop'
# Simpan program penampung email demo di folder lokal yang tidak ikut Git.
$dir = Join-Path (Split-Path $PSScriptRoot -Parent) '.local/mailpit'
$exe = Join-Path $dir 'mailpit.exe'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
if (!(Test-Path -LiteralPath $exe)) {
  $archive = Join-Path $dir 'mailpit.zip'
  Invoke-WebRequest -Uri 'https://github.com/axllent/mailpit/releases/download/v1.34.1/mailpit-windows-amd64.zip' -OutFile $archive -UseBasicParsing
  # Bandingkan SHA256 unduhan dengan nilai versi yang dipilih sebelum mengekstrak program.
  if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne '6a562cb4d37d5806fa024e0614de7513e0b132934d47bd9b249bed1ff31eced3') { throw 'Checksum Mailpit tidak cocok.' }
  Expand-Archive -LiteralPath $archive -DestinationPath $dir -Force
}
try { $info = Invoke-RestMethod 'http://127.0.0.1:8025/api/v1/info' -TimeoutSec 2 } catch { $info = $null }
if (!$info.Version) {
  $process = Start-Process -FilePath $exe -WorkingDirectory $dir -ArgumentList '--listen','127.0.0.1:8025','--smtp','127.0.0.1:1025','--database','mail.db' -WindowStyle Hidden -PassThru
  Start-Sleep -Seconds 1
  if ($process.HasExited) { throw 'Mailpit gagal dimulai. Periksa port 8025 dan 1025.' }
  Invoke-RestMethod 'http://127.0.0.1:8025/api/v1/info' -TimeoutSec 4 | Out-Null
}
Write-Output 'Mailpit aktif di http://127.0.0.1:8025'
