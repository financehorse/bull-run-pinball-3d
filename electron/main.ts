import { app, BrowserWindow, ipcMain, Menu, screen, session } from 'electron';
import { readFile, rename, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const testing = process.argv.includes('--smoke-test');
let win: BrowserWindow | null = null;
let reloads = 0;
const saveFile = () => join(app.getPath('userData'), 'save.json');

// Each version of the game keeps its own folder for saves.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', join(app.getPath('appData'), 'Bull Run Pinball 3D'));
if (!testing && !app.requestSingleInstanceLock()) app.quit();
// Let sound start without a click, and keep running at full speed on high refresh-rate screens.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('force_high_performance_gpu');

function create(): void {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 960, minHeight: 600, show: false, backgroundColor: '#05090c', title: 'Bull Run Pinball 3D',
    autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false, devTools: testing || !app.isPackaged },
  });
  win.once('ready-to-show', () => win?.show());
  // Some graphics drivers never report the first frame. Show the window anyway rather than nothing.
  setTimeout(() => { if (win && !win.isVisible()) win.show(); }, 3000);
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  // If the page process ever dies, bring the game back instead of leaving a blank window.
  win.webContents.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit' && reloads++ < 3) win?.reload(); });
  void win.loadFile(join(__dirname, 'index.html'), testing ? { hash: 'test' } : undefined);
}

/** Fills one screen with the game, wherever the window was before. */
function fill(id: number): void {
  const d = screen.getAllDisplays().find(x => x.id === id), w = win;
  if (!d || !w) return;
  const go = () => {
    if (w.isDestroyed()) return;
    if (w.isMaximized()) w.unmaximize();
    // This is also the window that leaving full screen returns to, so it stays inside the screen.
    const a = d.workArea, width = Math.round(a.width * 0.8), height = Math.round(a.height * 0.8);
    const b = { x: a.x + Math.round((a.width - width) / 2), y: a.y + Math.round((a.height - height) / 2), width, height };
    // Twice, because the first move between screens with different scaling is measured in the old screen's units.
    w.setBounds(b); w.setBounds(b); w.setFullScreen(true); w.focus();
  };
  if (w.isFullScreen()) { w.once('leave-full-screen', () => setTimeout(go, 50)); w.setFullScreen(false); } else go();
}
/** Tells the game when the screen under it changes: a TV plugged in, full screen, a new refresh rate. */
function watchDisplays(): void {
  let timer: NodeJS.Timeout | undefined;
  const tell = () => { clearTimeout(timer); timer = setTimeout(() => { if (win && !win.isDestroyed()) win.webContents.send('display:changed'); }, 300); };
  screen.on('display-added', tell); screen.on('display-metrics-changed', tell);
  screen.on('display-removed', () => {
    tell();
    // The cable came out. Bring a full screen game back to the screen that is left.
    setTimeout(() => {
      if (!win?.isFullScreen()) return;
      const b = win.getBounds(), d = screen.getDisplayMatching(b), s = d.bounds;
      if (b.x !== s.x || b.y !== s.y || b.width !== s.width || b.height !== s.height) fill(d.id);
    }, 1000);
  });
  win?.on('move', tell); win?.on('enter-full-screen', tell); win?.on('leave-full-screen', tell);
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

void app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // Chromium would otherwise fetch spelling dictionaries by itself.
  session.defaultSession.setSpellCheckerEnabled(false);
  if (process.platform !== 'darwin') session.defaultSession.setSpellCheckerLanguages([]);
  // The game is fully offline: refuse every request that is not one of its own files.
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|devtools|blob|data):/.test(d.url) }));
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  ipcMain.handle('save:load', async () => { try { return await readFile(saveFile(), 'utf8'); } catch { return null; } });
  let queue: Promise<unknown> = Promise.resolve();
  ipcMain.handle('save:write', (_e, json: unknown) => {
    if (typeof json !== 'string' || json.length > 100_000) return false;
    // Write to a temporary file first, so a power cut can never leave half a save behind.
    const job = queue.then(async () => {
      try { await mkdir(app.getPath('userData'), { recursive: true }); const tmp = saveFile() + '.tmp'; await writeFile(tmp, json, 'utf8'); await rename(tmp, saveFile()); return true; }
      catch (e) { console.warn('Could not save', e); return false; }
    });
    queue = job; return job;
  });
  ipcMain.on('win:fullscreen', () => win?.setFullScreen(!win.isFullScreen()));
  ipcMain.handle('display:state', () => {
    if (!win) return null;
    const here = screen.getDisplayMatching(win.getBounds());
    return {
      full: win.isFullScreen(), here: here.id, hz: here.displayFrequency,
      list: screen.getAllDisplays().map(d => ({ id: d.id, name: d.label || (d.internal ? 'This computer' : 'Screen'), w: Math.round(d.size.width * d.scaleFactor), h: Math.round(d.size.height * d.scaleFactor), hz: Math.round(d.displayFrequency) })),
    };
  });
  ipcMain.on('display:use', (_e, id: unknown) => { if (typeof id === 'number') fill(id); });
  ipcMain.on('win:quit', () => app.quit());
  create(); watchDisplays();
});
