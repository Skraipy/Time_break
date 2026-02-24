const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  getSettings: () => ipcRenderer.invoke('get-settings'),
  getRandomBreakTip: () => ipcRenderer.invoke('get-random-break-tip'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  getTimerState: () => ipcRenderer.invoke('get-timer-state'),
  setPause: (paused) => ipcRenderer.invoke('set-pause', paused),
  resetTimer: () => ipcRenderer.invoke('reset-timer'),
  getStats: () => ipcRenderer.invoke('get-stats'),
  quit: () => ipcRenderer.send('quit-app'),
  onWindowShown: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('window-shown', handler);
    return () => ipcRenderer.removeListener('window-shown', handler);
  },
});
