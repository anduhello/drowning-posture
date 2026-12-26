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
      let urlPath;
      try { urlPath = decodeURIComponent(request.url.split('?')[0]); }
      catch { return response.writeHead(400).end(); }
      const relativePath = urlPath === '/' ? 'posture-monitor-dist/index.html' : urlPath.replace(/^\/+/, '');
      const filePath = path.resolve(siteRoot, relativePath);
      if (!filePath.startsWith(path.join(siteRoot,'posture-monitor-dist') + path.sep) && filePath !== path.join(siteRoot,'project-posture.html') && filePath !== path.join(siteRoot,'assets','projects','posture-reward-face.png')) {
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
    server.listen(process.env.POSTURE_QA ? 0 : 48761, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  const qa = process.env.POSTURE_QA === '1';
  const {port} = await startLocalServer();
  const origin = 'http://127.0.0.1:' + port;
  const local = wc => wc?.getURL().startsWith(origin + '/');
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) =>
    cb(local(wc) && permission === 'media' && !details.mediaTypes?.includes('audio')));
  const win = new BrowserWindow({
    show:false, autoHideMenuBar:true, backgroundColor:'#031321',
    webPreferences:{preload:path.join(__dirname,'preload.js'),sandbox:true,contextIsolation:true,backgroundThrottling:false}
  });
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith(origin+'/')) e.preventDefault();});
  let large, small, compact;
  function resize(pet) {
    if (compact === pet) return {ok:true};
    if (win.isMaximized()) win.unmaximize();
    if (compact === true) small = win.getBounds();
    if (compact === false) large = win.getBounds();
    const a = (compact == null ? screen.getPrimaryDisplay() : screen.getDisplayMatching(win.getBounds())).workArea;
    const width = Math.min(1440,a.width-40), height = Math.min(960,a.height-40);
    win.setMinimumSize(0,0);
    win.setAlwaysOnTop(pet, 'floating');
    win.setMaximizable(!pet);
    win.setBounds(pet ? small || {x:a.x+a.width-354,y:a.y+a.height-254,width:336,height:236}
      : large || {x:a.x+Math.floor((a.width-width)/2),y:a.y+20,width,height});
    win.setMinimumSize(pet?310:640,pet?220:500);
    compact = pet;
    return {ok:true};
  }
  app.on('second-instance',()=>{win.restore();win.show();win.focus();});
  ipcMain.handle('posture:pin',()=>resize(true));
  ipcMain.handle('posture:restore',()=>resize(false));
  const startSmall = process.env.POSTURE_FULL !== '1';
  resize(startSmall);
  await win.loadURL(origin+'/posture-monitor-dist/index.html?desktop='+Number(startSmall));
  if (!qa) return win.show();
  await new Promise(resolve=>setTimeout(resolve,700));
  const click = selector => win.webContents.executeJavaScript('document.querySelector('+JSON.stringify(selector)+').click()');
  const pin = '.pet-actions button:last-child';
  for(const selector of startSmall ? ['.pet-expand',pin] : [pin,'.pet-expand']) {
    await click(selector);
    await new Promise(resolve=>setTimeout(resolve,500));
    const visible = await win.webContents.executeJavaScript('!!document.querySelector(".companion")');
    console.log('pet',visible,'top',win.isAlwaysOnTop(),'size',win.getSize());
    if(visible !== (selector === pin) || visible !== win.isAlwaysOnTop()) throw Error('mode mismatch');
  }
  app.quit();
}).catch(error=>{
  if(process.env.POSTURE_QA) console.error(error);
  else dialog.showErrorBox('体态桌宠启动失败', error.message);
  app.exit(1);
});
app.on('window-all-closed',()=>app.quit());
