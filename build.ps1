$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

$nodeDir = 'C:\Users\Дмитрий\Desktop\RMRP_Evolve\_tools\node-v26.14.0-win-x64'
if (Test-Path $nodeDir) { $env:Path = "$nodeDir;$env:Path" }

Write-Host 'Сборка интерфейса…'
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Сборка интерфейса завершилась с ошибкой' }

Write-Host 'Сборка приложения…'
npm run dist
if ($LASTEXITCODE -ne 0) { throw 'Упаковка завершилась с ошибкой' }

Write-Host ''
Write-Host "Готово. Файлы в $root\release"
