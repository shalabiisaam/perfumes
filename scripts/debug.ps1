$productsFile = 'E:/nafhat-perfumes/data/products.json'
$json = Get-Content $productsFile -Raw | ConvertFrom-Json
Write-Output ("count: " + $json.Count)
Write-Output ("first image: " + $json[0].images[0])
Write-Output ("thumb: " + $json[0].thumbs[0])
