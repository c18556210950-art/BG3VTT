# Run in the original Windows V9 project root. Only package authorized files.
param([string]$Root = (Get-Location).Path)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path -LiteralPath $Root).ProviderPath
if (!(Test-Path -LiteralPath (Join-Path $Root 'engine.js') -PathType Leaf)) {
    throw 'Run this script from the original V9 project root or specify -Root.'
}
$target = Join-Path $Root 'BG3VTT-v9-local-assets.zip'
if (Test-Path -LiteralPath $target) { throw "Already exists: $target" }
$files = @{}
function Add-LocalAsset([string]$Name) {
    $path = Join-Path $Root $Name
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) {
        Write-Warning "Missing: $Name"
        return
    }
    $item = Get-Item -LiteralPath $path
    if (!$item.Length -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        Write-Warning "Skipped empty file or link: $Name"
        return
    }
    $files[$Name] = $item.FullName
}
foreach ($name in @('book.js','phb-data.js','public/cave-meshes.js')) {
    Add-LocalAsset $name
    if (!$files.ContainsKey($name)) { continue }
    $body = [IO.File]::ReadAllText($files[$name])
    $base = Join-Path $Root 'tools/base.json'
    if ($body.Length -lt 200 -or ($name -eq 'phb-data.js' -and (Test-Path -LiteralPath $base) -and
        ($body -replace '^export const phb=', '').Trim() -eq [IO.File]::ReadAllText($base).Trim())) {
        Write-Warning "Skipped likely placeholder: $name"
        $files.Remove($name)
    }
}
foreach ($name in @('stone','metal','masonry','openings')) {
    Add-LocalAsset "public/deep/city/$name.png"
}
foreach ($name in @('field.bin','shell.json','room4.glb','room14.glb')) {
    Add-LocalAsset "public/deep/tunnel/assets/$name"
}
foreach ($dir in @('public/ui','public/textures','public/deep/tunnel/assets')) {
    $path = Join-Path $Root $dir
    $images = @(Get-ChildItem -LiteralPath $path -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Extension -in '.png','.webp','.jpg' })
    if (!$images.Count) { Write-Warning "No images: $dir" }
    foreach ($image in $images) { Add-LocalAsset "$dir/$($image.Name)" }
    Write-Host "$dir : $($images.Count) images"
}
if (!$files.Count) { throw 'No local assets found.' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$temp = "$target.$([guid]::NewGuid()).tmp"
try {
    $zip = [IO.Compression.ZipFile]::Open($temp, 'Create')
    try {
        foreach ($name in ($files.Keys | Sort-Object)) {
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $files[$name], $name)
        }
    } finally { $zip.Dispose() }
    [IO.File]::Move($temp, $target)
    Write-Host "Packed $($files.Count) files: $target"
} finally {
    if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp }
}
