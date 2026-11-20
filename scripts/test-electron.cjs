const electron = require('electron');
console.log('require electron type:', typeof electron, electron);
if (typeof electron === 'object' && electron.app) {
  electron.app.whenReady().then(() => {
    console.log('Ready fired successfully!');
    const win = new electron.BrowserWindow({ width: 800, height: 600 });
    win.loadURL('about:blank');
    setTimeout(() => {
      console.log('Closing test window...');
      electron.app.quit();
    }, 2000);
  });
}
