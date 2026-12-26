const fs = require('fs');
const path = require('path');

const productsFile = 'E:/nafhat-perfumes/data/products.json';
const photosDir = 'E:/nafhat-perfumes/assets/photos';

if (!fs.existsSync(productsFile) || !fs.existsSync(photosDir)) {
    console.log('Files or directory not found');
    process.exit(1);
}

const products = JSON.parse(fs.readFileSync(productsFile, 'utf8'));
const usedImages = new Set();

products.forEach(p => {
    if (p.images) p.images.forEach(img => usedImages.add(path.basename(img)));
    if (p.thumbs) p.thumbs.forEach(thumb => usedImages.add(path.basename(thumb)));
});

const allFiles = fs.readdirSync(photosDir);
let deletedCount = 0;
let keptCount = 0;

allFiles.forEach(file => {
    if (usedImages.has(file)) {
        keptCount++;
    } else {
        try {
            fs.unlinkSync(path.join(photosDir, file));
            deletedCount++;
        } catch (e) {}
    }
});

console.log(`Kept: ${keptCount}, Deleted: ${deletedCount}`);
