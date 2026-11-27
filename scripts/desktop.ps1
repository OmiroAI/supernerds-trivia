param([ValidateSet('Setup','Start','Stop')][string]$Action='Start')
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $Root
function Invoke-Docker {
    param([string[]]$Arguments)
    $saved = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try { & docker @Arguments; $code = $LASTEXITCODE }
    finally { $ErrorActionPreference = $saved }
    if ($code -ne 0) { throw 'Docker could not complete the command. See the message above. Saved games have not been deleted.' }
}
try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Install Docker Desktop, start it, then run this launcher again.' }
    $engine = (Invoke-Docker -Arguments @('info','--format','{{.OSType}}') | Out-String).Trim()
    if ($engine -ne 'linux') { throw 'Docker Desktop must be running Linux containers. Start its engine and retry.' }
    Invoke-Docker -Arguments @('compose','version') | Out-Null
    $Identity = '1000:1000'
    if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) { $Identity = "$(id -u):$(id -g)" }
    function Invoke-Helper {
        param([string[]]$Arguments)
        Invoke-Docker -Arguments (@('run','--rm','--user',$Identity,'-v',"${Root}:/work",'-w','/work','node:24-bookworm-slim','node') + $Arguments)
    }
    if ($Action -eq 'Setup') {
        $hint = ''
        if (Get-Command Get-NetIPConfiguration -ErrorAction SilentlyContinue) {
            $network = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1
            if ($network) { $hint = $network.IPv4Address.IPAddress | Select-Object -First 1 }
        }
        Invoke-Docker -Arguments @('run','--rm','-it','--user',$Identity,'-e',"TRIVIA_HOST_IP=$hint",'-v',"${Root}:/work",'-w','/work','node:24-bookworm-slim','node','scripts/desktop-setup.mjs')
        exit 0
    }
    $mode = (Invoke-Helper -Arguments @('scripts/desktop-config.mjs','mode') | Out-String).Trim()
    $project = (Invoke-Helper -Arguments @('scripts/desktop-config.mjs','project') | Out-String).Trim()
    $ComposeArgs = @('compose','--env-file','.env','-f','compose.yaml')
    if ($project) { $ComposeArgs += @('-p',$project) }
    switch ($mode) {
        'lan' { $ComposeArgs += @('-f','compose.lan.yaml') }
        'tunnel' { $ComposeArgs += @('-f','compose.tunnel.yaml') }
        'demo' { $ComposeArgs += @('-f','compose.demo.yaml') }
        'local' { }
        default { throw 'Run Setup Trivia to select a valid connection mode.' }
    }
    function Invoke-Compose { param([string[]]$Arguments) Invoke-Docker -Arguments ($ComposeArgs + $Arguments) }
    if ($Action -eq 'Stop') {
        Invoke-Compose -Arguments @('down','--remove-orphans')
        Write-Host 'Trivia stopped. Saved games and questions are kept. Run Start Trivia to resume.'
        exit 0
    }
    Write-Host 'Checking questions and starting Trivia. The first build can take a few minutes...'
    Invoke-Compose -Arguments @('build','trivia')
    Invoke-Compose -Arguments @('run','--rm','--no-deps','trivia','node','scripts/check-quiz.mjs','local/game.json')
    if ($mode -eq 'demo') {
        Invoke-Compose -Arguments @('up','-d','--remove-orphans','trivia')
        Invoke-Compose -Arguments @('up','-d','--no-deps','--force-recreate','quick-tunnel')
        Write-Host 'Waiting for a temporary public address...'
        $url = ''
        for ($i=0; $i -lt 30; $i++) {
            $saved = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
            try { $log = (& docker @ComposeArgs logs --no-color --tail=100 quick-tunnel 2>&1 | Out-String); $code=$LASTEXITCODE }
            finally { $ErrorActionPreference = $saved }
            if ($code -ne 0) { throw 'Could not read the temporary tunnel logs.' }
            $found = [regex]::Matches($log,'https://[a-z0-9-]+\.trycloudflare\.com')
            if ($found.Count -gt 0) { $url = $found[$found.Count-1].Value; break }
            Start-Sleep -Seconds 2
        }
        if (-not $url) { throw 'No demo address was received. Check your internet and run Start again, or choose another mode.' }
        Invoke-Helper -Arguments @('scripts/desktop-config.mjs','demo-url',$url) | Out-Null
        Invoke-Compose -Arguments @('up','-d','--no-deps','trivia')
    } else { Invoke-Compose -Arguments @('up','-d','--remove-orphans') }
    Write-Host 'Waiting for the app to be ready...'
    $ready = $false
    for ($i=0; $i -lt 30; $i++) {
        $saved = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        try { & docker @ComposeArgs exec -T trivia node -e "fetch('http://localhost:3100/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))" 1>$null 2>$null; $code=$LASTEXITCODE }
        finally { $ErrorActionPreference = $saved }
        if ($code -eq 0) { $ready=$true; break }
        Start-Sleep -Seconds 2
    }
    if (-not $ready) { Invoke-Compose -Arguments @('logs','--tail=25','trivia'); throw 'Startup failed. Your saved game is retained.' }
    $url = (Invoke-Helper -Arguments @('scripts/desktop-config.mjs','url') | Out-String).Trim()
    Write-Host "Host screen: $url/screen"
    Write-Host "Players:     $url/play"
    Write-Host 'Use the host PIN from Setup / .env. Keep this computer awake and Docker Desktop running.'
    if ($mode -eq 'local') { Write-Host 'This address works only on this computer. Run Setup to enable phone access.' }
    if ($mode -eq 'lan') { Write-Host 'Phones must use the same trusted Wi-Fi. Allow the selected port on private networks in Windows Firewall.' }
    if ($mode -eq 'tunnel') { Write-Host 'If the public address does not load, check the Cloudflare hostname and origin (http://trivia:3100).' }
    if ($env:TRIVIA_NO_BROWSER -ne '1') { Start-Process -FilePath "$url/screen" }
} catch {
    Write-Host "`nCould not complete $Action`: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'If Docker Desktop is stopped, start it and retry. See docs/DESKTOP.md for help.'
    exit 1
}
