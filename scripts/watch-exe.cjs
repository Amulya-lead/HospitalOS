const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('----------------------------------------------------');
console.log(' HospitalOS Auto-Build Watcher Active');
console.log(' Watching src/ for any changes...');
console.log(' Changes will automatically trigger a clean build');
console.log('----------------------------------------------------');

let timeout = null;
let isBuilding = false;

function triggerBuild() {
  if (isBuilding) return;
  isBuilding = true;
  console.log('\n[Auto-Build] Code change detected. Rebuilding web app...');
  const start = Date.now();
  try {
    execSync('npm run build', { stdio: 'inherit' });
    console.log(`[Auto-Build] Build completed in ${((Date.now() - start) / 1000).toFixed(1)}s.`);
  } catch (err) {
    console.error('[Auto-Build] Build failed with errors:', err.message);
  } finally {
    isBuilding = false;
    console.log('[Auto-Build] Waiting for next file change...\n');
  }
}

const srcDir = path.join(__dirname, '..', 'src');

fs.watch(srcDir, { recursive: true }, (eventType, filename) => {
  if (!filename) return;
  if (filename.includes('node_modules') || filename.includes('dist') || filename.includes('release')) return;
  if (!/\.(tsx?|css|html|json)$/i.test(filename)) return;

  if (timeout) clearTimeout(timeout);
  timeout = setTimeout(() => {
    triggerBuild();
  }, 1000);
});

