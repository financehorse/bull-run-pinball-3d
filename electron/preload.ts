import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('host', {
  load: (): Promise<string | null> => ipcRenderer.invoke('save:load'),
  save: (json: string): Promise<boolean> => ipcRenderer.invoke('save:write', json),
  toggleFullscreen: (): void => ipcRenderer.send('win:fullscreen'),
  display: (): Promise<unknown> => ipcRenderer.invoke('display:state'),
  useDisplay: (id: number): void => ipcRenderer.send('display:use', id),
  onDisplay: (f: () => void): void => { ipcRenderer.on('display:changed', () => f()); },
  quit: (): void => ipcRenderer.send('win:quit'),
});
