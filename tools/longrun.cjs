// Plays the real app nonstop and watches memory: xvfb-run node tools/longrun.cjs minutes
const { _electron } = require('playwright'); const path = require('path');
(async () => {
  const mins = +(process.argv[2] || 30), errs = [];
  const app = await _electron.launch({ executablePath: require('electron'), args: [path.resolve('.'), '--smoke-test', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc', `--user-data-dir=/tmp/brp-long-${process.pid}`] });
  const p = await app.firstWindow(); p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.stack));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(960, 600));
  await p.waitForFunction(() => window.__t);
  await p.evaluate(() => {
    __t.quality.scale = 0.5; __t.view.setQuality(0, 0.5); window.__games = 0; window.__floors = {}; window.__bad = 0; let hold = [0, 0], boss = 0;
    setInterval(() => {
      const g = __t.game, w = g.world; if (__t.paused) return;
      if (__t.menus.open || g.phase === 'attract') { if (g.phase === 'over' || g.phase === 'attract') { window.__games++; [...document.querySelectorAll('#overlay button')].find(b => /Play again|opening bell|Sign/.test(b.textContent))?.click(); } return; }
      if (w.ballOnPlunger() && !g.pending) { if (!g.plungerHeld) g.setPlunger(true); else if (g.plunger > Math.random()) g.setPlunger(false); }
      for (const i of [0, 1]) {
        if (hold[i] > 0) { if (--hold[i] === 0) g.setFlipper(i, false); continue; }
        if (w.balls.some(b => b.mode === 'free' && w.flippers.some(f => f.def.floor === b.floor && (f.side < 0) === !!i && Math.hypot(b.x - f.x, b.y - f.y) < 11 && Math.abs(b.x - f.x) > 3))) { g.setFlipper(i, true); hold[i] = 8; }
      }
      if (!Number.isFinite(g.score) || w.balls.some(b => !Number.isFinite(b.x + b.y))) window.__bad++;
      for (const b of w.balls) window.__floors[b.floor] = (window.__floors[b.floor] || 0) + 1; if (Math.random() < 0.002) g.nudge(1);
    }, 16);
  });
  const sample = () => p.evaluate(() => { window.gc?.(); return { heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1), geo: __t.view.renderer.info.memory.geometries, tex: __t.view.renderer.info.memory.textures, dom: document.querySelectorAll('*').length, frames: __t.perf.frames, starts: window.__games, bad: window.__bad, floors: window.__floors }; });
  for (let m = 0; m <= mins; m++) { const s = await sample(); const mem = await app.evaluate(({ app }) => Math.round(app.getAppMetrics().reduce((a, x) => a + x.memory.workingSetSize, 0) / 1024)); if (m % 3 === 0 || m === mins) console.log(`${m} min`, JSON.stringify({ ...s, totalMB: mem })); if (m < mins) await p.waitForTimeout(60000); }
  console.log('console problems:', errs.length, errs.slice(0, 5)); await app.close(); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
