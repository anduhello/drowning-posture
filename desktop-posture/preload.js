const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('postureDesktop', {
  pin: () => ipcRenderer.invoke('posture:pin'),
  restore: () => ipcRenderer.invoke('posture:restore'),
  onResume: (callback) => {
    const listener = () => callback();
    ipcRenderer.on('posture:resume-camera', listener);
    return () => ipcRenderer.removeListener('posture:resume-camera', listener);
  }
});
