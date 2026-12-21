$ErrorActionPreference = 'Stop'
$taskRoot = $PSScriptRoot
$studioUrl = 'http://127.0.0.1:5198'
$studioOnline = $false
try {
    $studioHealth = Invoke-RestMethod -Uri "$studioUrl/api/health" -TimeoutSec 2
    $studioOnline = $studioHealth.moduleId -eq 'website-management'
} catch { }
if (-not $studioOnline) {
    $nodeCommand = Get-Command node -ErrorAction SilentlyContinue
    $nodePath = if ($nodeCommand) { $nodeCommand.Source } else { 'C:\Users\home\AppData\Local\Programs\LumiraxDev\node-v24.22.0-win-x64\node.exe' }
    if (-not (Test-Path -LiteralPath $nodePath)) { throw '找不到 Node.js 24 以上版本，請先安裝。' }
    if (-not (Test-Path -LiteralPath (Join-Path $taskRoot 'node_modules'))) { throw '請先在本專案執行 npm ci，完成依賴安裝。' }
    if (-not (Test-Path -LiteralPath (Join-Path $taskRoot 'dist\editor\index.html'))) { throw '請先在本專案執行 npm run build。' }
    $studioLogs = Join-Path $taskRoot '.logs'
    New-Item -ItemType Directory -Path $studioLogs -Force | Out-Null
    Start-Process -FilePath $nodePath -ArgumentList @('server/index.mjs', '--built') -WorkingDirectory $taskRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $studioLogs 'studio.out.log') -RedirectStandardError (Join-Path $studioLogs 'studio.err.log') | Out-Null
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        Start-Sleep -Milliseconds 200
        try { $studioHealth = Invoke-RestMethod -Uri "$studioUrl/api/health" -TimeoutSec 1; if ($studioHealth.moduleId -eq 'website-management') { $studioOnline = $true; break } } catch { }
    }
    if (-not $studioOnline) { throw '工作台尚未啟動，請查看 .logs/studio.err.log。' }
}
Start-Process $studioUrl
