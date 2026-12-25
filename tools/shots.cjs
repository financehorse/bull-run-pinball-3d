// Launches the real app, stages every floor, boss and menu, and saves screenshots: xvfb-run -a node tools/shots.cjs outDir [w] [h] [part,part]
const { _electron } = require('playwright'); const path = require('path');
const PARTS = ['floors', 'more', 'bosses', 'menus'], out = process.argv[2], w = +(process.argv[3] || 1360), h = +(process.argv[4] || 860), tag = `${w}x${h}`, only = process.env.SHOTS_PART;
// The parts share nothing, so they run side by side.
if (!only) { const list = (process.argv[5] || PARTS.join()).split(','); Promise.all(list.map(part => new Promise(done => require('child_process').spawn(process.execPath, process.argv.slice(1), { env: { ...process.env, SHOTS_PART: part }, stdio: 'inherit' }).on('exit', done)))).then(c => process.exit(c.some(Boolean) ? 1 : 0)); return; }
(async () => {
  const app = await _electron.launch({ executablePath: require('electron'), args: [path.resolve('.'), '--smoke-test', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=/tmp/brp-${tag}-${process.pid}`] });
  const p = await app.firstWindow(); const errs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('PAGEERROR ' + e.stack));
  await app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0].setContentSize(s[0], s[1]), [w, h]);
  await p.waitForFunction(() => window.__t, null, { timeout: 90000 }).catch(async e => { console.log(errs, await p.textContent('#loading')); throw e; });
  // Full quality, whatever this machine's software renderer would have chosen
  await p.evaluate(() => { __t.quality.apply('high'); __t.quality.frame = () => false; __t.view.setQuality(2, 1); }); await p.waitForTimeout(1500);
  const shot = n => p.screenshot({ path: `${out}/${tag}-${n}.png` });
  /** Waits for this many more pictures, since software rendering is far slower than any real machine. */
  const frames = async n => { const f = await p.evaluate(() => __t.perf.frames); await p.waitForFunction(k => __t.perf.frames >= k, f + n, { timeout: 120000 }); };
  const begin = async () => {
    await p.keyboard.press('Enter'); await frames(3);
    await p.evaluate(() => { const g = __t.game; g.score = 48215600; g.rank = 9; g.phase = 'play'; g.saveLeft = 99; g.sinkOpen = true;
      // Holds balls still, so a scene can be photographed. Each is x, y and floor.
      window.pose = balls => { const w = g.world; w.clearBalls(); for (const [x, y, f] of balls) { const b = w.addBall(x, y, 0, 0, f || 0); b.entered = true; } clearInterval(window.__h); window.__h = setInterval(() => w.balls.forEach((b, i) => { if (balls[i]) { b.x = balls[i][0]; b.y = balls[i][1]; b.vx = b.vy = 0; b.stillFor = 0; } }), 4); }; });
  };
  /** Lets the camera and fades finish without drawing every step on the way. */
  const settle = async () => { await p.waitForTimeout(60); await p.evaluate(() => { for (let i = 0; i < 60; i++) __t.view.update(__t.game, 1, 0.06, 0); }); await frames(2); };
  const stage = async (n, fn, arg) => { await p.evaluate(fn, arg); await settle(); await shot(n); };
  const at = (n, ...balls) => stage(n, b => pose(b), balls);
  if (only === 'floors') {
    await shot('01-title'); await p.keyboard.press('Enter'); await frames(2); await p.keyboard.down('Space'); await p.waitForTimeout(600); await settle(); await shot('01-plunger'); await p.keyboard.up('Space');
    await p.evaluate(() => { __t.game.quit(); __t.menus.title(); }); await begin();
    await stage('02-trading', () => { pose([[41, 24]]); __t.game.market.enter('bull', 30); __t.game.leverage = 2; __t.game.eps[0] = true; });
    await p.evaluate(() => __t.game.market.enter('normal', 0)); await at('03-midtown', [44, 146]);
    await at('04-penthouse', [42, 224]); await at('05-roof', [44, 156, 1]);
  }
  if (only === 'more') {
    await begin(); await at('06-pool', [44, 40, 2]); await at('07-left-street', [6, 100]); await at('08-right-street', [94, 96]);
    await p.evaluate(() => { __t.view.cameraMode = 'full'; }); await at('09-full', [41, 24], [44, 146], [42, 224], [44, 156, 1]);
    // A ball riding the rollercoaster
    await p.evaluate(() => { __t.view.cameraMode = 'follow'; const g = __t.game, w = g.world; clearInterval(window.__h); w.clearBalls(); const b = w.addBall(50, 150, 0, 0, 1); b.entered = true; w.sendBall(b.id, 'coaster'); window.__h = setInterval(() => { b.s = w.rails[b.rail].len * 0.45; b.vs = 0; }, 4); });
    await settle(); await shot('10-coaster');
  }
  if (only === 'bosses') {
    await begin();
    for (const [i, s, y, f] of [[0, 3, 208, 0], [1, 7, 34, 2], [2, 11, 208, 0], [3, 15, 150, 1], [4, 19, 208, 0]]) {
      await p.evaluate(([s, y, f]) => { const g = __t.game; g.boss.sleep(g.world); g.rank = s; g.wakeBoss(); pose([[42, y, f]]); }, [s, y, f]);
      await p.waitForFunction(() => __t.game.boss.fighting, null, { timeout: 120000 }); await settle(); await shot('2' + i + '-boss');
      await p.evaluate(() => { const b = __t.game.boss; b.hp = Math.ceil(b.def.hp * 0.3); b.next = 0; b.turn = b.def.attacks.indexOf('paper'); }); await p.waitForFunction(() => __t.game.boss.papers.some(q => q.live && q.t > 0.8), null, { timeout: 90000 }); await shot('2' + i + '-attack');
    }
  }
  if (only === 'menus') {
    const open = async (name, fn) => { await p.evaluate(fn); await frames(2); await shot('3-' + name); };
    await p.evaluate(() => { __t.save.secrets = ['door', 'hold']; });
    await open('secrets', () => __t.menus.secrets(() => {})); await open('practice', () => __t.menus.practice(() => {})); await open('help', () => __t.menus.help(() => {})); await open('scores', () => __t.menus.scores(() => {}));
    await open('settings', () => __t.menus.settings(() => {}, true)); await open('graphics', () => __t.menus.graphics(() => {})); await open('over', () => __t.menus.over(48215600, 8));
    await p.evaluate(() => { __t.menus.title(); }); await begin(); await at('3-play', [41, 24]); await p.keyboard.press('p'); await frames(2); await shot('3-pause');
  }
  await p.evaluate(() => { const i = __t.view.renderer.info; i.autoReset = false; i.reset(); __t.view.render(); });
  const perf = await p.evaluate(() => ({ frames: __t.perf.frames, avgMs: +(__t.perf.work / __t.perf.frames).toFixed(1), calls: __t.view.renderer.info.render.calls, triangles: __t.view.renderer.info.render.triangles, mem: __t.view.renderer.info.memory }));
  console.log(only, tag, JSON.stringify(perf), 'console problems:', errs.length, errs.slice(0, 6));
  await app.close(); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(only, e); process.exit(2); });
