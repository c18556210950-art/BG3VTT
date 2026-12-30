param([string]$Output = (Join-Path $PSScriptRoot '../../BG3VTT-Desktop-x64.exe'))

$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$outputPath = [IO.Path]::GetFullPath($Output)
$sdkVersion = '1.0.3595.46'
$sdkPackage = Join-Path $env:TEMP "bg3vtt-webview2-$sdkVersion.zip"
$nodeVersion = 'v22.23.2'
$nodeName = "node-$nodeVersion-win-x64"
$nodePackage = Join-Path $env:TEMP "bg3vtt-$nodeName.zip"
$nodeChecksum = '1177b4137ba5adaa56354ae40f1080c7450e8ae09cecb47da459d1c52ac99f97'
$nodeExeChecksum = '0d0f5e39f9f3d9587bc19f73eab3c2c9c4903fd02d6dbf9c853dd81b3d95fad4'
$buildDir = Join-Path $env:TEMP ('bg3vtt-build-' + [guid]::NewGuid().ToString('N'))
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'

if (!(Test-Path -LiteralPath $compiler)) { throw '.NET Framework x64 compiler is missing.' }
if (!(Test-Path -LiteralPath $sdkPackage)) {
    $uri = "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdkVersion/microsoft.web.webview2.$sdkVersion.nupkg"
    Invoke-WebRequest -Uri $uri -OutFile $sdkPackage -UseBasicParsing
}
$installedNode = Get-Command node.exe -ErrorAction SilentlyContinue | Select-Object -First 1
$nodeLicense = if ($installedNode) { Join-Path (Split-Path $installedNode.Source) 'LICENSE' }
$canReuseNode = $installedNode -and (Test-Path -LiteralPath $nodeLicense) -and
    (Get-FileHash -LiteralPath $installedNode.Source -Algorithm SHA256).Hash -eq $nodeExeChecksum
if (!$canReuseNode -and !(Test-Path -LiteralPath $nodePackage)) {
    $partial = "$nodePackage.partial"
    $uri = "https://nodejs.org/dist/$nodeVersion/$nodeName.zip"
    Invoke-WebRequest -Uri $uri -OutFile $partial -UseBasicParsing
    if ((Get-FileHash -LiteralPath $partial -Algorithm SHA256).Hash -ne $nodeChecksum) { throw 'Node.js archive checksum mismatch.' }
    Move-Item -LiteralPath $partial -Destination $nodePackage
}
if (!$canReuseNode -and (Get-FileHash -LiteralPath $nodePackage -Algorithm SHA256).Hash -ne $nodeChecksum) { throw 'Node.js archive checksum mismatch.' }

Add-Type -AssemblyName System.IO.Compression.FileSystem
$payload = Join-Path $buildDir 'payload'
$web = Join-Path $payload 'www'
$desktop = Join-Path $web 'desktop'
New-Item -ItemType Directory -Path $desktop -Force | Out-Null
try {
    $package = [IO.Compression.ZipFile]::OpenRead($sdkPackage)
    try {
        $sdkFiles = @(
            'lib/net462/Microsoft.Web.WebView2.Core.dll'
            'lib/net462/Microsoft.Web.WebView2.WinForms.dll'
            'runtimes/win-x64/native/WebView2Loader.dll'
            'LICENSE.txt'
            'NOTICE.txt'
        )
        foreach ($path in $sdkFiles) {
            $entry = $package.GetEntry($path)
            if (!$entry) { throw "WebView2 SDK file missing: $path" }
            $target = Join-Path $payload $entry.Name
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $target)
        }
    } finally { $package.Dispose() }

    if ($canReuseNode) {
        Copy-Item -LiteralPath $installedNode.Source -Destination (Join-Path $payload 'node.exe')
        Copy-Item -LiteralPath $nodeLicense -Destination (Join-Path $payload 'Node-LICENSE.txt')
    } else {
        $node = [IO.Compression.ZipFile]::OpenRead($nodePackage)
        try {
            [IO.Compression.ZipFileExtensions]::ExtractToFile($node.GetEntry("$nodeName/node.exe"), (Join-Path $payload 'node.exe'))
            [IO.Compression.ZipFileExtensions]::ExtractToFile($node.GetEntry("$nodeName/LICENSE"), (Join-Path $payload 'Node-LICENSE.txt'))
        } finally { $node.Dispose() }
    }

    $files = 'phb.js','phb-data.js','engine.js','room-catalog.js','room-manager.js','book.js','dice.js','road.js','rules.js','sight.js','takeover.css'
    foreach ($file in $files) { Copy-Item -LiteralPath (Join-Path $project $file) -Destination $web }
    foreach ($directory in 'dev','scene','public','three') {
        if ($directory -eq 'public') {
            $publicDir = New-Item -ItemType Directory -Path (Join-Path $web 'public')
            Get-ChildItem -LiteralPath (Join-Path $project 'public') |
                Where-Object { $_.Name -notin 'cave-people.js' } |
                Copy-Item -Destination $publicDir.FullName -Recurse
        } else {
            Copy-Item -LiteralPath (Join-Path $project $directory) -Destination $web -Recurse
        }
    }
    foreach ($file in 'index.html','app.js','style.css','online.js','relay.cjs') {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $desktop
    }
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'player') -Destination $desktop -Recurse

    & (Join-Path $payload 'node.exe') --no-lazy --experimental-vm-modules --no-warnings (Join-Path $PSScriptRoot 'validate.cjs') $web
    if ($LASTEXITCODE -ne 0) { throw 'Desktop module validation failed.' }

    $archive = Join-Path $buildDir 'payload.zip'
    [IO.Compression.ZipFile]::CreateFromDirectory($payload, $archive, [IO.Compression.CompressionLevel]::Optimal, $false)
    $exe = Join-Path $buildDir 'BG3VTT-Desktop-x64.exe'
    & $compiler /nologo /utf8output /codepage:65001 /target:winexe "/win32manifest:$PSScriptRoot/app.manifest" /platform:x64 /optimize+ "/out:$exe" `
        /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.IO.Compression.dll `
        /reference:System.IO.Compression.FileSystem.dll "/resource:$archive,BG3VTT.Payload" `
        "/reference:$payload/Microsoft.Web.WebView2.Core.dll" "/reference:$payload/Microsoft.Web.WebView2.WinForms.dll" `
        (Join-Path $PSScriptRoot 'Program.cs')
    if ($LASTEXITCODE -ne 0) { throw "Compiler exited with code $LASTEXITCODE" }
    Copy-Item -LiteralPath $exe -Destination $outputPath -Force
    Get-Item -LiteralPath $outputPath
} finally {
    $resolved = (Get-Item -LiteralPath $buildDir).FullName
    if ($resolved -eq [IO.Path]::GetFullPath($buildDir) -and (Split-Path $resolved -Leaf) -match '^bg3vtt-build-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
