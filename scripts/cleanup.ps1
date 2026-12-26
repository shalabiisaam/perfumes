$productsFile = 'E:/nafhat-perfumes/data/products.json'
$photosDir = 'E:/nafhat-perfumes/assets/photos'

if (!(Test-Path $productsFile) -or !(Test-Path $photosDir)) {
    Write-Output 'Files or directory not found'
    exit 1
}

$json = Get-Content $productsFile -Raw | ConvertFrom-Json
$used = @()

foreach ($item in $json) {
    if ($item.images) {
        foreach ($img in $item.images) {
            $used += [System.IO.Path]::GetFileName($img)
        }
    }
    if ($item.thumbs) {
        foreach ($th in $item.thumbs) {
            $used += [System.IO.Path]::GetFileName($th)
        }
    }
}

$unique = @($used | Select-Object -Unique)
Write-Output ("Total entries: " + $used.Count)
Write-Output ("Unique names: " + $unique.Count)

$files = Get-ChildItem -Path $photosDir
$del = 0

foreach ($f in $files) {
    if ($unique -notcontains $f.Name) {
        Remove-Item -Path $f.FullName -Force
        $del++
    }
}

Write-Output ("Deleted $del unused files")
