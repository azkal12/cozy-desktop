// Cozy Desktop — preload (sandboxed). Exposes a small, explicit API to the page;
// the page never gets Node or direct file-system access.
const { contextBridge, ipcRenderer } = require('electron');

const unwrap = (res) => {
  if (res && res.error) throw new Error(res.error);
  return res;
};

contextBridge.exposeInMainWorld('cozyDB', {
  /** Synchronous: the page needs its data before the first render. */
  load: () => unwrap(ipcRenderer.sendSync('db:load')),
  apply: (changes) => ipcRenderer.invoke('db:apply', changes).then(unwrap),
  /** Synchronous last-chance write while the window is closing. */
  applySync: (changes) => unwrap(ipcRenderer.sendSync('db:applySync', changes)),
  replaceAll: (data) => ipcRenderer.invoke('db:replaceAll', data).then(unwrap),
  /** changes made elsewhere (the Lively wallpaper) */
  onExternalChange: (cb) => {
    const fn = (_e, changes) => cb(changes);
    ipcRenderer.on('db:external', fn);
    return () => ipcRenderer.removeListener('db:external', fn);
  },
  kind: 'app',
  setMeta: (key, value) => ipcRenderer.invoke('db:setMeta', key, value).then(unwrap),

  snapshots: () => ipcRenderer.invoke('snap:list').then(unwrap),
  hasSnapshotToday: (kind) => ipcRenderer.invoke('snap:hasToday', kind).then(unwrap),
  writeSnapshot: (kind, text) => ipcRenderer.invoke('snap:write', kind, text).then(unwrap),
  readSnapshot: (name) => ipcRenderer.invoke('snap:read', name).then(unwrap),
  openBackupFolder: () => ipcRenderer.invoke('snap:openFolder').then(unwrap),

  exportBackup: (text, suggestedName) => ipcRenderer.invoke('backup:export', text, suggestedName).then(unwrap),
  pickBackup: () => ipcRenderer.invoke('backup:pick').then(unwrap),

  getStartup: () => ipcRenderer.invoke('app:getStartup').then(unwrap),
  setStartup: (on) => ipcRenderer.invoke('app:setStartup', on).then(unwrap),
  setTitleBar: (color, symbol) => ipcRenderer.invoke('app:titleBar', color, symbol).then(unwrap),
  appInfo: () => ipcRenderer.invoke('app:info').then(unwrap),
  /** only answers when the app runs under the automated tests */
  testWindow: (op) => ipcRenderer.invoke('test:window', op).then(unwrap),

  wallpaper: {
    status: () => ipcRenderer.invoke('wallpaper:status').then(unwrap),
    resolvePair: (id, approve) => ipcRenderer.invoke('wallpaper:pair', id, approve).then(unwrap),
    prepare: () => ipcRenderer.invoke('wallpaper:prepare').then(unwrap),
    applyLively: (folder) => ipcRenderer.invoke('wallpaper:applyLively', folder).then(unwrap),
    openFolder: (folder) => ipcRenderer.invoke('wallpaper:openFolder', folder).then(unwrap),
    onPairRequest: (cb) => {
      const fn = (_e, req) => cb(req);
      ipcRenderer.on('wallpaper:pair', fn);
      return () => ipcRenderer.removeListener('wallpaper:pair', fn);
    },
  },

  desktop: {
    get: () => ipcRenderer.invoke('desktop:get').then(unwrap),
    set: (patch) => ipcRenderer.invoke('desktop:set', patch).then(unwrap),
    setFullscreen: (on) => ipcRenderer.invoke('desktop:fullscreen', on).then(unwrap),
    resetWindow: () => ipcRenderer.invoke('desktop:resetWindow').then(unwrap),
    onChange: (cb) => {
      const fn = (_e, state) => cb(state);
      ipcRenderer.on('desktop:state', fn);
      return () => ipcRenderer.removeListener('desktop:state', fn);
    },
  },
});
