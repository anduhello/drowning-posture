const { app, BrowserWindow, dialog, ipcMain, session, screen } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const siteRoot = path.resolve(__dirname, '..');
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.wasm': 'application/wasm', '.task': 'application/octet-stream',
  '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml'
};

function startLocalServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((request, response) => {
      const urlPath = decodeURIComponent((request.url || '/').split('?')[0]);
      const relativePath = urlPath === '/' ? 'posture-monitor-dist/index.html' : urlPath.replace(/^\/+/, '');
      const filePath = path.resolve(siteRoot, relativePath);
      if (!filePath.startsWith(siteRoot + path.sep)) {
        response.writeHead(403).end('Forbidden');
        return;
      }
      fs.readFile(filePath, (error, data) => {
        if (error) {
          response.writeHead(404).end('Not found');
          return;
        }
        response.writeHead(200, { 'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        response.end(data);
      });
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function createPetWindow(port, forceCompact = false) {
  const qaMode = process.env.POSTURE_QA === '1';
  const fullMode = !forceCompact && process.env.POSTURE_FULL === '1';
  const display = screen.getPrimaryDisplay().workArea;
  const width = fullMode ? Math.min(1440, display.width - 80) : 420;
  const height = fullMode ? Math.min(960, display.height - 80) : 280;
  const petWindow = new BrowserWindow({
    width,
    height,
    x: fullMode ? display.x + Math.round((display.width - width) / 2) : display.x + display.width - width - 18,
    y: fullMode ? display.y + Math.round((display.height - height) / 2) : display.y + display.height - height - 18,
    title: '体态桌宠',
    alwaysOnTop: !fullMode,
    resizable: true,
    minimizable: true,
    maximizable: fullMode,
    autoHideMenuBar: true,
    backgroundColor: '#031321',
    show: !qaMode,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  if (!fullMode) petWindow.setAlwaysOnTop(true, 'floating');
  petWindow.loadURL(`http://127.0.0.1:${port}/posture-monitor-dist/index.html?desktop=${qaMode || fullMode ? '0' : '1'}`);
  petWindow.webContents.on('did-fail-load', (_event, code, description) => {
    if (!qaMode) dialog.showErrorBox('体态桌宠无法打开', `${description}（${code}）`);
  });
  return petWindow;
}

app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media');
  });
  const { port } = await startLocalServer();
  let compactWindow = null;
  const mainWindow = createPetWindow(port);
  ipcMain.handle('posture:pin', (event) => {
    if (compactWindow && !compactWindow.isDestroyed()) {
      compactWindow.show();
      compactWindow.focus();
      return { ok: true, reused: true };
    }
    compactWindow = createPetWindow(port, true);
    compactWindow.once('closed', () => {
      compactWindow = null;
      if (!app.isQuitting && !mainWindow.isDestroyed()) {
        mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send('posture:resume-camera');
      }
    });
    compactWindow.webContents.once('did-finish-load', () => {
      if (process.env.POSTURE_QA !== '1') compactWindow.show();
      const sourceWindow = BrowserWindow.fromWebContents(event.sender);
      if (sourceWindow && !sourceWindow.isDestroyed()) sourceWindow.minimize();
    });
    return { ok: true, reused: false };
  });
  ipcMain.handle('posture:restore', () => {
    const target = compactWindow;
    if (target && !target.isDestroyed()) setTimeout(() => {
      if (!target.isDestroyed()) target.close();
    }, 80);
    return { ok: true };
  });
  if (process.env.POSTURE_QA === '1') mainWindow.webContents.once('did-finish-load', async () => {
    if (process.env.POSTURE_FULL === '1') {
      await mainWindow.webContents.executeJavaScript('window.postureDesktop.pin()');
      await new Promise((resolve) => setTimeout(resolve, 500));
      const pinCount = BrowserWindow.getAllWindows().length;
      const pet = BrowserWindow.getAllWindows().find((window) => window !== mainWindow);
      if (pet) await pet.webContents.executeJavaScript('window.postureDesktop.restore()');
      await new Promise((resolve) => setTimeout(resolve, 400));
      console.log(`POSTURE_DESKTOP_QA_OK pinWindows=${pinCount} restoredWindows=${BrowserWindow.getAllWindows().length} mainVisible=${mainWindow.isVisible()}`);
      app.quit();
      return;
    }
    console.log('POSTURE_DESKTOP_QA_OK');
    app.quit();
  });
}).catch((error) => dialog.showErrorBox('体态桌宠启动失败', error?.message || String(error)));

app.on('before-quit', () => { app.isQuitting = true; });
app.on('window-all-closed', () => app.quit());
