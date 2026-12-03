# Registro attività di Syncro Flow dal telefono al PC (3/12).
#
# Segue il registro mentre si prova e lo salva in un file per ogni sessione di prova, in `registro-prove/`
# (fuori da git). Ferma con Ctrl+C.
#   registro-AAAAMMGG-HHMMSS.log  le righe utili: registro dell'app (SyncroLog), apertura da tag, React Native, crash
#   logcat-AAAAMMGG-HHMMSS.log    tutto il logcat della sessione, per quando serve il contesto
#
# Esempi:
#   ./scripts/registro-poco.ps1                       # Poco X3 Pro (predefinito)
#   ./scripts/registro-poco.ps1 -Device 100.115.151.30:5555
#   ./scripts/registro-poco.ps1 -Scarica              # copia il file del registro tenuto dall'app e esce
param(
  [string]$Device = '192.168.8.115:5555',
  [string]$Cartella = (Join-Path $PSScriptRoot '..\registro-prove'),
  [switch]$Scarica
)

$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path $Cartella | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'

if ($Scarica) {
  # il file che l'app tiene da sé (anche dei momenti in cui il PC non seguiva)
  $remote = '/sdcard/Android/data/com.redako35.syncroflow/files/registro'
  foreach ($name in 'registro-1.txt', 'registro.txt') {
    & adb -s $Device pull "$remote/$name" (Join-Path $Cartella "app-$stamp-$name") 2>$null | Out-Null
  }
  Get-ChildItem $Cartella -Filter "app-$stamp-*" | ForEach-Object { "Scaricato: $($_.FullName)" }
  exit 0
}

& adb -s $Device get-state | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Telefono $Device non raggiungibile con adb" }

$utili = Join-Path $Cartella "registro-$stamp.log"
$tutto = Join-Path $Cartella "logcat-$stamp.log"
$pattern = 'SyncroLog|SyncroNfcLaunch|ReactNative|Fabric|MountItem|frame callback|AndroidRuntime|FATAL|TeamLink|SyncroNotify|syncroflow'
$w1 = [System.IO.StreamWriter]::new($utili, $true, [System.Text.UTF8Encoding]::new($false)); $w1.AutoFlush = $true
$w2 = [System.IO.StreamWriter]::new($tutto, $true, [System.Text.UTF8Encoding]::new($false)); $w2.AutoFlush = $true
$info = & adb -s $Device shell "getprop ro.product.model; dumpsys package com.redako35.syncroflow | grep versionName"
$w1.WriteLine("# sessione $stamp, telefono $Device, $($info -join ' ')")
Write-Host "Registro in $utili (Ctrl+C per fermare)"
try {
  # -T 1: solo da adesso in poi
  & adb -s $Device logcat -v threadtime -T 1 | ForEach-Object {
    $w2.WriteLine($_)
    if ($_ -match $pattern) { $w1.WriteLine($_); Write-Host $_ }
  }
} finally {
  $w1.Dispose(); $w2.Dispose()
  Write-Host "Salvato: $utili"
}
