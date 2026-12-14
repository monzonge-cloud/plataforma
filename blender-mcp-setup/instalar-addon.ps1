$env:DISABLE_TELEMETRY = 'true'
$uvx = "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe\uvx.exe"
$env:BLENDERMCP_ADDONS_DIR = "$env:APPDATA\Blender Foundation\Blender\5.3\scripts\addons"
New-Item -ItemType Directory -Force $env:BLENDERMCP_ADDONS_DIR | Out-Null
& $uvx mcp-for-blender install-addon
& "$env:ProgramFiles\Blender Foundation\Blender 5.3\blender.exe" --background --python "$PSScriptRoot\activar.py"
Write-Output FIN-ADDON
