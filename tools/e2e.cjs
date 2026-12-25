// End-to-end check of the real app with real key presses: xvfb-run node tools/e2e.cjs shotDir
const { _electron } = require('playwright'); const path = require('path'), fs = require('fs'), assert = require('assert/strict');
const dir = `/tmp/brp-e2e-${process.pid}`, out = process.argv[2]; const errs = [];
const launch = async () => {
  const app = await _electron.launch({ executablePath: require('electron'), args: [path.resolve(process.argv[3] || '.'), '--smoke-test', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--user-data-dir=${dir}`] });
  const p = await app.firstWindow();
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); }); p.on('pageerror', e => errs.push(e.stack));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1100, 700));
  await p.waitForFunction(() => window.__t); await p.evaluate(() => { /* All 14 flippers: one side up, the other down. */ __t.side = s => __t.game.world.flippers.every(f => (Math.abs(f.angle - f.def.up) < 0.05) === (f.side === s)); __t.quality.scale = 0.5; __t.view.setQuality(0, 0.5); }); await p.waitForTimeout(500);
  return { app, p };
};
// The four parts share nothing, so they run side by side.
const only = process.env.E2E_PART;
if (!only) { Promise.all(['play', 'save', 'boss', 'tv'].map(part => new Promise(done => require('child_process').spawn(process.execPath, process.argv.slice(1), { env: { ...process.env, E2E_PART: part }, stdio: 'inherit' }).on('exit', done)))).then(c => process.exit(c.some(Boolean) ? 1 : 0)); return; }
const step = n => console.log('ok  ' + n);
(async () => {
  let { app, p } = await launch(); const shot = n => out && p.screenshot({ path: `${out}/e2e-${n}.png` }); const key = async (k, t = 250) => { await p.keyboard.press(k); await p.waitForTimeout(t); };
  const G = f => p.evaluate(f);
  if (only === 'play') {
  // Menus by keyboard
  await shot('title'); assert.ok(!(await p.textContent('#overlay')).includes('Boss practice'));
  await key('ArrowUp'); await key('ArrowUp'); await key('Enter'); await key('ArrowUp'); await key('Enter'); assert.equal(await G(() => __t.menus.open), 'practice'); await shot('practice');
  await key('Escape'); assert.equal(await G(() => __t.menus.open), 'settings'); await key('Escape'); assert.equal(await G(() => __t.menus.open), 'title');
  await key('ArrowDown'); await key('Enter'); assert.equal(await G(() => __t.menus.open), 'help'); await shot('help'); await key('Escape');
  for (let i = 0; i < 2; i++) await key('ArrowDown'); await key('Enter'); assert.equal(await G(() => __t.menus.open), 'secrets'); assert.match(await p.textContent('#overlay'), /0 of 12 found/); await shot('secrets'); await key('Escape');
  for (let i = 0; i < 3; i++) await key('ArrowDown'); await key('Enter'); assert.equal(await G(() => __t.menus.open), 'scores'); await shot('scores'); await key('Escape');
  await key('ArrowUp'); await key('ArrowUp'); assert.equal(await G(() => document.activeElement.textContent), 'Settings'); await key('Enter'); await shot('settings');
  await key('Escape'); step('menus work from the keyboard');
  // Play
  await key('Enter'); assert.equal(await G(() => __t.game.phase), 'ready');
  await p.keyboard.down('z'); await p.waitForFunction(() => __t.side(1), null, { timeout: 5000 }); await p.keyboard.up('z');
  await p.keyboard.down('ArrowRight'); await p.waitForFunction(() => __t.side(-1), null, { timeout: 5000 }); await p.keyboard.up('ArrowRight'); step('flippers follow their keys');
  await p.keyboard.down('Space'); await p.waitForTimeout(1900); await p.keyboard.up('Space'); await p.waitForFunction(() => __t.game.phase === 'play', null, { timeout: 15000 }); step('plunger launches the ball');
  await key('p'); assert.ok(await G(() => __t.paused)); await p.click('text=Settings'); assert.ok(!(await p.textContent('#overlay')).includes('Boss practice')); await key('Escape'); const t0 = await G(() => __t.game.time); await p.waitForTimeout(400); assert.equal(await G(() => __t.game.time), t0); await key('p'); assert.ok(!(await G(() => __t.paused))); step('pause freezes the game and resumes');
  await key('x', 100); assert.ok(await G(() => __t.game.tilt > 0)); step('nudge works');
  await key('c'); assert.equal(await G(() => __t.view.cameraMode + __t.save.settings.camera), 'fullfull'); await shot('whole-table'); await key('c'); assert.equal(await G(() => __t.view.cameraMode), 'follow'); step('camera key switches views');
  // Graphics device lost
  await G(() => { window.__lost = __t.view; __t.view.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
  await p.waitForFunction(() => __t.view !== window.__lost, null, { timeout: 30000 }); await p.waitForTimeout(1500); assert.equal(await G(() => document.querySelectorAll('#stage canvas').length), 1); assert.ok(await G(() => __t.paused)); await key('Enter');
  const f = await G(() => (__t.view.setQuality(0, 0.5), __t.perf.frames)), w0 = Date.now(); await p.waitForFunction(n => __t.perf.frames > n + 20, f, { timeout: 30000 }); console.log(`    20 frames drawn ${Date.now() - w0} ms after recovery`); assert.ok(!(await G(() => __t.paused))); await shot('after-gpu-loss'); step('recovers from a lost graphics device');
  await app.close(); }
  if (only === 'save') {
  await key('ArrowUp'); await key('ArrowUp'); await key('Enter'); await p.locator('#set-music').fill('0.1'); await key('Escape'); await key('Enter');
  // A secret, found by tapping it out before the launch, goes into the save
  await G(() => __t.game.secrets.find('code')); await p.waitForTimeout(500); assert.deepEqual(await G(() => __t.save.secrets), ['code']);
  // Game over and high score
  await G(() => { const g = __t.game; g.ball = 3; g.extraBalls = 0; g.saveLeft = 0; g.score = 777777777; g.phase = 'play'; g.world.clearBalls(); g.world.events.push({ id: 'drain', x: 50, y: 0, z: 0, v: 0, ball: 1 }); });
  await p.waitForFunction(() => __t.menus.open === 'over', null, { timeout: 60000 }); await p.keyboard.type('d$k9z'); await shot('gameover'); await key('Enter', 700); await shot('richlist');
  assert.deepEqual(await G(() => __t.save.scores[0].name), 'DK9'); step('high score entry');
  await p.waitForTimeout(400); await app.close();
  const saved = JSON.parse(fs.readFileSync(dir + '/save.json', 'utf8')); assert.equal(saved.scores[0].name, 'DK9'); assert.equal(saved.settings.music, 0.1); assert.equal(saved.settings.camera, 'follow'); assert.deepEqual(saved.secrets, ['code']);
  ({ app, p } = await launch()); assert.equal(await p.evaluate(() => __t.save.scores[0].name + __t.save.settings.music), 'DK90.1'); assert.ok(await p.evaluate(() => __t.game.secrets.found.has('code'))); await app.close(); step('scores, secrets and settings survive a restart');
  fs.writeFileSync(dir + '/save.json', '{"scores":[{"na'); ({ app, p } = await launch()); assert.equal(await p.evaluate(() => __t.save.scores.length), 10); await app.close(); step('a corrupt save does not stop the game');
  }
  if (only === 'boss') {
  // Boss practice, start to finish, leaves the records alone
  const before = await G(() => JSON.stringify(__t.save.scores));
  await key('ArrowUp'); await key('ArrowUp'); await key('Enter'); await key('ArrowUp'); await key('Enter'); await key('ArrowDown'); await key('Enter'); await p.waitForFunction(() => __t.game.practice && __t.game.boss.active && __t.game.boss.index === 1, null, { timeout: 30000 });
  await p.waitForFunction(() => { const g = __t.game; if (g.world.balls.length) { const b = g.world.balls[0]; b.x = 50; b.y = 34; b.floor = 2; b.z = -24; b.mode = 'free'; b.vx = b.vy = 0; b.entered = true; } return g.boss.fighting; }, null, { timeout: 60000 }); await shot('boss');
  await G(() => { const g = __t.game; g.phase = 'play'; g.saveLeft = 60; g.boss.hp = 1; g.world.events.push({ id: 'bossDeep', x: 50, y: 60, z: -24, v: 200, ball: 1 }); });
  await p.waitForFunction(() => __t.menus.open === 'over', null, { timeout: 90000 }); assert.ok(await G(() => __t.game.practiceWon)); await shot('practice-won'); assert.equal(await G(() => JSON.stringify(__t.save.scores)), before); step('boss practice runs and records nothing'); await app.close();
  }
  if (only === 'tv') {
  // Graphics options, by keyboard. Settings is two up from the top of the title menu, and Graphics three up from Back.
  const pressed = label => p.evaluate(l => document.querySelector(`.choice[aria-label="${l}"] [aria-pressed=true]`).textContent, label);
  await key('ArrowUp'); await key('ArrowUp'); await key('Enter'); await key('ArrowUp'); await key('ArrowUp'); await key('ArrowUp'); await key('Enter'); assert.equal(await G(() => __t.menus.open), 'graphics');
  await key('ArrowDown'); assert.equal(await G(() => document.activeElement.textContent + document.activeElement.parentElement.ariaLabel), 'AutoPreset');
  const on = () => G(() => __t.view.composer.passes.some(q => q.constructor.name === __t.view.bloom?.constructor.name && q === __t.view.bloom));
  await key('ArrowRight'); await key('Enter', 600); assert.equal(await G(() => __t.save.settings.quality), 'high'); assert.ok(await on()); await shot('graphics');
  await key('ArrowDown'); await key('ArrowRight'); await key('Enter', 600); assert.equal(await pressed('Bloom'), 'Off'); assert.ok(!(await on())); assert.equal(await G(() => __t.view.samples), 4); await shot('bloom-off'); step('bloom switches off on its own, from the keyboard');
  const pick = async (l, v) => { await p.click(`.choice[aria-label="${l}"] button:text-is("${v}")`); await p.waitForTimeout(400); };
  await pick('Shadows', 'Off'); assert.ok(!(await G(() => __t.view.key.castShadow))); await shot('shadows-off'); await pick('Shadows', 'High'); assert.ok(await G(() => __t.view.key.castShadow));
  await pick('Bloom', 'Strong'); assert.equal(await G(() => __t.view.bloom.strength), 0.5); await shot('bloom-strong'); await pick('Edge smoothing', 'Off'); await pick('Resolution', '50%'); assert.equal(await G(() => Math.round(200 * __t.view.canvas.width / __t.view.canvas.clientWidth / devicePixelRatio)), 100);
  await p.locator('#set-brightness').fill('1'); await p.waitForTimeout(300); assert.ok(await G(() => __t.view.renderer.toneMappingExposure > 2)); await shot('bright'); await pick('Frame rate', 'Show'); await p.waitForTimeout(1500); assert.match(await p.textContent('#fps'), /fps/);
  await p.click('text=Reset graphics'); await p.waitForTimeout(400); assert.equal(await G(() => __t.save.settings.graphics.bloom + __t.save.settings.brightness), 'preset0.5'); step('every graphics option changes the picture, and reset undoes them');
  // A pretend TV beside the real screen, at the 30 Hz many run 4K at. It is plugged in while the menu is open.
  await G(() => { __t.quality.apply('low'); __t.view.setQuality(0, 0.5); }); await key('Escape'); await p.click('text=Screen and TV'); assert.equal(await p.locator('.choice[aria-label="Show the game on"]').count(), 0);
  await app.evaluate(({ screen, BrowserWindow }) => {
    const real = screen.getPrimaryDisplay(), box = { x: 1400, y: 0, width: 1280, height: 720 }, tv = { ...real, id: 77, label: 'Living room TV', bounds: box, workArea: box, size: { width: 1280, height: 720 }, scaleFactor: 3, displayFrequency: 30 }, w = BrowserWindow.getAllWindows()[0];
    global.log = []; screen.getAllDisplays = () => [real, tv]; screen.getDisplayMatching = b => (b.x >= 1400 ? tv : real); const set = w.setBounds.bind(w); w.setBounds = b => { global.log.push(b); set(b); }; w.setFullScreen = v => { global.log.push(v); w.isFullScreen = () => v; w.emit(v ? 'enter-full-screen' : 'leave-full-screen'); }; screen.emit('display-added');
  });
  await p.waitForSelector('text=Living room TV, 3840 × 2160, 30 Hz', { timeout: 5000 }); await shot('screen'); await p.click('text=Living room TV'); await p.waitForFunction(() => __t.quality.refresh === 30 && document.documentElement.classList.contains('full'), null, { timeout: 8000 });
  const log = await app.evaluate(() => global.log); assert.deepEqual(log[0], { x: 1528, y: 72, width: 1024, height: 576 }); assert.equal(log.at(-1), true); assert.equal(await pressed('Full screen'), 'On'); assert.match(await pressed('Show the game on'), /TV/); step('a TV shows up when plugged in, and the game moves to it');
  await pick('Text size', 'Large'); await p.locator('#set-edge').fill('0.5'); await p.waitForTimeout(500);
  const fit = await G(() => { const r = document.getElementById('ticker').getBoundingClientRect(), c = __t.view.canvas.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return [r.left / innerWidth, 1 - r.bottom / innerHeight, c.width - s.width, c.height - s.height]; });
  for (const [i, v] of [0.03, 0.03, 0, 0].entries()) assert.ok(Math.abs(fit[i] - v) < (i < 2 ? 0.002 : 1), JSON.stringify(fit)); await shot('edge'); step('the edge margin pulls everything in'); await p.waitForTimeout(400); await app.close();
  const s = JSON.parse(fs.readFileSync(dir + '/save.json', 'utf8')).settings; assert.equal(s.text + s.edge, 'large0.5');
  }
  console.log(only + ', console problems:', errs.length, errs); process.exit(errs.length ? 1 : 0);
})().catch(e => { console.error(e, errs); process.exit(1); });
