const fs = require('fs');

// Read PNG header and IHDR
console.log('Checking hospitalos-hero-pristine-2k.png:');
const file = 'public/images/hospitalos-hero-pristine-2k.png';
const stats = fs.statSync(file);
console.log('File size:', stats.size);
