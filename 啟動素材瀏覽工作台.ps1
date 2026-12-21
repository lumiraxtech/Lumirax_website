$ErrorActionPreference='Stop'
$taskRoot=$PSScriptRoot
$taskExecutable=Join-Path $taskRoot 'node_modules\electron\dist\electron.exe'
if(-not(Test-Path -LiteralPath $taskExecutable)){throw '請先執行 npm install 並安裝 Electron 官方套件。'}
if(-not(Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 5198 -State Listen -ErrorAction SilentlyContinue)){throw '請先啟動本機官網管理工作台（5198）。'}
Start-Process -FilePath $taskExecutable -ArgumentList 'desktop/main.mjs' -WorkingDirectory $taskRoot -WindowStyle Normal
