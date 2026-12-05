$ErrorActionPreference = 'Stop'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Install Node.js 22 or later from https://nodejs.org/.'
}
& node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)'
if ($LASTEXITCODE -ne 0) { throw 'VisionCore requires Node.js 22 or later.' }
Push-Location $PSScriptRoot
try {
    & node --env-file-if-exists=.env server.js
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
