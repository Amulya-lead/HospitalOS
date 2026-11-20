const { spawn } = require('child_process');
const http = require('http');
const path = require('path');

const DEV_URL = 'http://127.0.0.1:3000';
const rootDir = path.join(__dirname, '..');

function waitForServer(url, retries = 40) {
  return new Promise((resolve, reject) => {
    const attempt = (n) => {
      http
        .get(url, (res) => {
          res.resume();
          resolve();
        })
        .on('error', () => {
          if (n <= 0) return reject(new Error('Vite dev server timed out'));
          setTimeout(() => attempt(n - 1), 350);
        });
    };
    attempt(retries);
  });
}

async function start() {
  const viteBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const viteProc = spawn(viteBin, ['run', 'dev'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32'
  });

  await waitForServer(DEV_URL);

  const electronPath = require('electron');
  const electronProc = spawn(electronPath, [path.join(__dirname, 'main.cjs'), '--dev'], {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'development', VITE_DEV_SERVER_URL: DEV_URL }
  });

  electronProc.on('close', (code) => {
    viteProc.kill();
    process.exit(code || 0);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});

