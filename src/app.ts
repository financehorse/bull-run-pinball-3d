import { cool, HEAT, sceneFor } from './audio/music';
import { Sound } from './audio/synth';
import { DT } from './physics/world';
import { QualityGovernor } from './render/quality';
import { BLUE, GOLD, GREEN, RED } from './render/chart';
import { sx, sz, View } from './render/scene';
import { Game } from './rules/game';
import { parseSave, TEXT_SIZES } from './save';
import { Hud } from './ui/hud';
import { Menus, type DisplayState } from './ui/menus';
import { BUMPERS, FLOOR_Z, idNumber, POOL, ROOF, STREET } from './table/layout';

interface Host {
  load(): Promise<string | null>; save(json: string): Promise<boolean>; toggleFullscreen(): void; quit(): void;
  display(): Promise<DisplayState | null>; useDisplay(id: number): void; onDisplay(f: () => void): void;
}
const host = (window as unknown as { host?: Host }).host;
const KEY = 'bull-run-pinball-3d';
const VIOLET = '#b48bff';
const testing = location.hash === '#test';

async function main(): Promise<void> {
  const fonts = ['400 20px Array', '500 20px Technor', '700 20px Technor', '800 20px Technor', '600 20px RX100'];
  await Promise.all(fonts.map(f => document.fonts.load(f).catch(() => [])));
  let raw: string | null = null;
  try { raw = host ? await host.load() : localStorage.getItem(KEY); } catch { /* start fresh */ }
  const save = parseSave(raw);
  let saveTimer = 0;
  const persist = () => { clearTimeout(saveTimer); saveTimer = window.setTimeout(() => { const j = JSON.stringify(save); if (host) void host.save(j); else try { localStorage.setItem(KEY, j); } catch { /* private mode */ } }, 200); };

  const stage = document.getElementById('stage')!;
  const game = new Game(testing ? 12345 : Date.now());
  game.secrets.found = new Set(save.secrets);
  const sound = new Sound(), hud = new Hud(), quality = new QualityGovernor(save.settings.quality);
  let view = new View(stage, game.world.rails);
  let paused = false, contextLost = false;
  hud.best = save.scores[0]?.score ?? 0;

  const layout = () => view.resize(stage.clientWidth, stage.clientHeight);
  /** Text size and edge margin, which the style sheet turns into the sizes of everything on screen. */
  const applyScreen = () => {
    const s = save.settings, root = document.documentElement;
    root.style.setProperty('--t', String(TEXT_SIZES[s.text])); root.style.setProperty('--e', String(1 - s.edge * 0.12));
    root.dataset.text = s.text; document.getElementById('fps')!.hidden = !s.fps;
  };
  const applyQuality = () => view.setQuality(quality.level, quality.scale, save.settings.graphics);
  const setupView = () => {
    view.setBrightness(save.settings.brightness); view.cameraMode = save.settings.camera; document.getElementById('mini')!.replaceChildren(view.chart.canvas);
    applyQuality(); layout(); view.warmUp(game);
    view.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); contextLost = true; pause(); setTimeout(rebuild, 400); }, { once: true });
  };
  // A lost graphics device (driver update, sleep) gets a brand new view. The game itself is untouched.
  let tries = 0;
  const rebuild = () => {
    try { const old = view; view = new View(stage, game.world.rails); old.dispose(); contextLost = false; tries = 0; setupView(); }
    catch (e) { console.warn('Waiting for the graphics device', e); if (++tries < 20) setTimeout(rebuild, 1000); }
  };

  const inGame = () => game.phase === 'ready' || game.phase === 'play' || game.phase === 'bonus';
  const releaseAll = () => { game.setFlipper(0, false); game.setFlipper(1, false); held.clear(); };
  const pause = () => { if (!inGame() || paused) return; paused = true; releaseAll(); if (game.plungerHeld) { game.plungerHeld = false; game.plunger = 0; } sound.rolling(0); menus.pause(); };
  const resume = () => { paused = false; menus.close(); last = 0; };
  const begin = (go: () => void) => { hud.reset(); hud.best = save.scores[0]?.score ?? 0; paused = false; menus.close(); sound.resume(); slow = 0; energy = 0; go(); };
  const menus = new Menus({
    save, canQuit: !!host, display: () => display,
    fullscreen: () => toggleFull(), useDisplay: id => host?.useDisplay(id),
    start: () => begin(() => game.start()), practice: i => begin(() => game.startPractice(i)),
    resume, toTitle: () => { game.quit(); paused = false; hud.reset(); menus.title(); },
    quit: () => host?.quit(), click: () => { sound.resume(); sound.play('click'); },
    changed: () => { view.cameraMode = save.settings.camera; sound.volumes(save.settings.sfx, save.settings.music); persist(); },
    graphicsChanged: () => { if (quality.setting !== save.settings.quality) quality.apply(save.settings.quality); view.setBrightness(save.settings.brightness); if (applyQuality()) view.warmUp(game); persist(); },
    screenChanged: () => { applyScreen(); layout(); persist(); },
  });

  /* ---------- The screen it is shown on ---------- */
  const toggleFull = () => { if (host) host.toggleFullscreen(); else if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); };
  let display: DisplayState | null = null, shown = '';
  const readDisplay = async () => {
    display = host ? await host.display().catch(() => null) : { full: !!document.fullscreenElement, here: 0, hz: 60, list: [] };
    if (!display) return;
    document.documentElement.classList.toggle('full', display.full);
    quality.refresh = display.hz;
    // A different screen deserves a fresh start: Auto may have stepped down for the last one.
    const now = display.here + '@' + display.hz;
    if (shown && shown !== now && !contextLost) { quality.apply(save.settings.quality); applyQuality(); layout(); }
    shown = now; menus.displayChanged();
  };
  host?.onDisplay(() => void readDisplay());
  document.addEventListener('fullscreenchange', () => void readDisplay());

  /* ---------- Keyboard ---------- */
  const held = new Set<string>();
  const LEFT = ['KeyZ', 'ArrowLeft', 'KeyA'], RIGHT = ['Slash', 'ArrowRight', 'KeyD'], PLUNGE = ['Space', 'ArrowDown'];
  const sync = () => { game.setFlipper(0, LEFT.some(k => held.has(k))); game.setFlipper(1, RIGHT.some(k => held.has(k))); };
  window.addEventListener('keydown', e => {
    sound.resume();
    if (e.code === 'F11') { e.preventDefault(); if (!e.repeat) toggleFull(); return; }
    if (menus.open) { if (menus.open === 'pause' && e.code === 'KeyP') return resume(); menus.key(e); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (LEFT.includes(e.code) || RIGHT.includes(e.code) || PLUNGE.includes(e.code) || ['ArrowUp', 'KeyX', 'Period', 'Tab'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') return pause();
    if (e.code === 'KeyC') { save.settings.camera = view.cameraMode = save.settings.camera === 'follow' ? 'full' : 'follow'; persist(); return; }
    held.add(e.code); sync();
    if (PLUNGE.includes(e.code)) game.setPlunger(true);
    else if (e.code === 'KeyX') game.nudge(1); else if (e.code === 'Period') game.nudge(-1); else if (e.code === 'ArrowUp') game.nudge(0);
  });
  window.addEventListener('keyup', e => {
    if (!held.delete(e.code)) return;
    sync();
    if (PLUNGE.includes(e.code) && !PLUNGE.some(k => held.has(k))) game.setPlunger(false);
  });
  window.addEventListener('blur', () => { if (!testing) pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !testing) pause(); });
  window.addEventListener('resize', () => { if (!contextLost) layout(); });

  /* ---------- Reactions ---------- */
  const COLORS = { green: GREEN, gold: GOLD, red: RED, blue: BLUE };
  const floorAt = (z: number) => (z > 14 ? ROOF : z < -8 ? POOL : STREET);
  /** Whether something at this height can be seen. The street shows through the glass roof. */
  const seen = (z: number) => { const f = floorAt(z), now = view.rig.floor; return f === now || (f === STREET && now === ROOF); };
  const react = () => {
    const F = view.fx, flash = 0.35 + save.settings.shake * 0.65;
    for (const f of game.fx) {
      if (f.t === 'score') { if (seen(f.z)) hud.popup(view, f.amount, f.x, f.y, f.z); }
      else if (f.t === 'banner') hud.banner(f.title, f.sub, f.tone);
      else if (f.t === 'news') hud.headline(f.text);
      else if (f.t === 'cue') cue(f.name, f.n);
      else if (f.t === 'damage') { if (seen(f.z)) hud.damage(view, f.n, f.crit, f.x, f.y, f.z); }
      else if (f.t === 'boss') bossFx(f.name, sx(f.x), sz(f.y), f.z);
      else if (f.t === 'secret') { save.secrets = [...game.secrets.found]; persist(); }
      else {
        const e = f.ev, X = sx(e.x), Z = sz(e.y), loud = Math.min(1, e.v / 260), fl = floorAt(e.z), G = FLOOR_Z[fl], on = seen(e.z);
        const burst = (up: number, c: string, n: number, speed: number, lift?: number) => { if (on) F.burst(X, G + up, Z, c, n, speed, lift, G); };
        const glint = (up: number, c: string, power: number, x = X, z = Z) => { if (on) F.flash(x, G + up, z, c, power * flash); };
        if (/^bumper/.test(e.id)) {
          const n = idNumber(e.id), b = BUMPERS[n], c = COLORS[b.color];
          energy += HEAT.bumper; sound.play('bumper', on ? 0.8 : 0.35, 0.94 + (n % 3) * 0.09 + game.bumperLevel * 0.06, n % 3 + game.bumperLevel); view.board.hitBumper(n); burst(2, c, 14, 34); glint(5, c, 420, sx(b.x), sz(b.y)); if (on) F.kick(0.22);
        } else if (/^sling/.test(e.id)) { const i = e.id === 'slingL' ? 0 : 1; energy += HEAT.sling; sound.play('sling', 0.75); view.board.hitSling(i); burst(1.5, i ? RED : GREEN, 9, 28); if (on) F.kick(0.16); }
        else if (/^(candle|call|put|shield|crate)\d/.test(e.id)) { const c = e.id.startsWith('crate') ? GOLD : GREEN; burst(2, c, 18, 30, 1); glint(4, c, 300); if (on) F.kick(0.14); }
        else if (/^(eps|gold|fomo|ipo|dark)\d/.test(e.id)) { view.board.hitStand(e.id); burst(1.5, e.id[0] === 'g' ? GOLD : /^[fd]/.test(e.id) ? BLUE : GREEN, 9, 24); }
        else if (e.id === 'boss') { burst(4, GOLD, 16, 38, 1); if (on) F.kick(0.3); }
        else if (e.id === 'fell' || e.id === 'land') { sound.play('drop', 0.5, 0.8); burst(0.6, '#bfe9ff', 10, 20, 0.3); }
        else if (e.id === 'takeoff') { sound.play('zoom', 0.9); burst(1, RED, 22, 34, 0.8); if (on) F.kick(0.3); }
        else if (e.id === 'wall') { if (on) sound.play('wall', 0.08 + loud * 0.5, 0.92 + Math.random() * 0.16); if (e.v > 170) burst(1.3, '#bfe9ff', 5, 18); }
        else if (e.id === 'flipperHit') sound.play('hit', 0.15 + loud * 0.6);
        else if (e.id === 'ballHit') { sound.play('ball', 0.2 + loud * 0.6); burst(1.3, '#ffffff', 5, 18); }
        else if (e.id === 'spin') sound.play('spin', 0.5, 0.8 + Math.min(1, e.v / 45) * 0.6);
        else if (e.id === 'launched') view.board.openGate();
        else if (e.id === 'plunge') { sound.play('plunge'); F.kick(0.15); }
        else if (/^(coaster|skybridge|moonshot)Enter$/.test(e.id)) sound.play('zoom', 0.8);
        else if (/^(sub[NS]|slot\d|sink|tube|service|shell)Enter$/.test(e.id)) sound.play('tunnel', 0.7);
        else if (/^(ramp.|elevator|corkscrew|hatch|orbit.|roofExit)Enter$/.test(e.id)) sound.play('rampUp', 0.6);
        else if (e.id === 'railDrop') { if (on) sound.play('drop', 0.6); }
        else if (/Kick$/.test(e.id)) { sound.play('kick', 0.9); burst(1.5, GOLD, 14, 30); }
      }
    }
    game.fx.length = 0;
  };
  // Seconds of slow motion left, for the end of a boss fight.
  let slow = 0;
  // How lively play has been lately. The music follows it.
  let energy = 0;
  const bossFx = (name: string, X: number, Z: number, z: number) => {
    const F = view.fx, flash = 0.35 + save.settings.shake * 0.65, G = FLOOR_Z[game.boss.lair.floor], on = seen(z);
    const burst = (dx: number, y: number, dz: number, c: string, n: number, speed: number, up?: number) => { if (on) F.burst(X + dx, y, Z + dz, c, n, speed, up, FLOOR_Z[floorAt(z)]); };
    switch (name) {
      case 'ready': case 'phase': cry(0.9); F.kick(0.7); break;
      case 'wind': sound.play('warn', 0.5, 0.8); break;
      case 'throw': sound.play('throw'); break;
      case 'shields': sound.play('pull'); F.kick(0.3); break;
      case 'stomp': sound.play('stomp'); F.kick(1); for (let i = 0; i < 3; i++) burst((i - 1) * 6, G + 0.5, 3, game.boss.def.species === 'whale' ? BLUE : RED, 18, 60, 0.3); break;
      case 'dive': case 'surface': sound.play('splash', 1, name === 'dive' ? 0.8 : 1.1); F.kick(0.4); for (let i = 0; i < 4; i++) burst((i - 1.5) * 4, G + 1, 0, BLUE, 20, 40, 1.4); break;
      case 'gust': sound.play('gust'); F.kick(0.3); break;
      case 'short': sound.play('bear', 0.7); break;
      case 'frozen': sound.play('freeze'); burst(0, z + 2, 0, BLUE, 26, 26, 1); break;
      case 'parry': energy += HEAT.parry; sound.play('parry'); burst(0, z + 1, 0, GOLD, 22, 44, 1); if (on) F.flash(X, z + 3, Z, GOLD, 350 * flash); break;
      case 'paperHit': case 'shredded': sound.play('smash', 0.7); burst(0, z, 0, RED, 20, 36, 1); break;
      case 'dying': sound.play('fallen'); sound.play('bossCrit'); slow = 1.1; F.kick(1); if (on) F.flash(X, G + 8, Z, GOLD, 700 * flash); for (let i = 0; i < 5; i++) burst(0, G + 3 + i * 2, 0, i % 2 ? GOLD : RED, 30, 62, 1.6); break;
      case 'dead': sound.play('stomp'); sound.play('kaching'); for (let i = 0; i < 6; i++) burst(i * 4 - 10, G + 3, 4, GOLD, 30, 55, 1.8); F.kick(0.6); break;
    }
  };
  /** Bears roar, the Whale sings and the Swan shrieks. */
  const cry = (vol: number, low = 1) => { const b = game.boss, s = b.def.species; if (s === 'bear') sound.play('roar', vol, [1.25, 1, 1, 1, 0.8][b.index] * low); else sound.play(s === 'whale' ? 'whale' : 'shriek', vol, low); };
  /** Sparks along the floor in the middle of the picture. */
  const party = (n: number, size: number, speed: number, up: number, two = GOLD) => { const l = view.rig.look; for (let i = 0; i < n; i++) view.fx.burst(l.x + (i - (n - 1) / 2) * 8, l.y + 3, l.z + (i % 3) * 7 - 7, i % 2 ? GOLD : two, size, speed, up, l.y); };
  const cue = (name: string, n = 0) => {
    const F = view.fx;
    switch (name) {
      case 'flipUp': case 'flipDown': case 'tilt': case 'warn': case 'lane': case 'nudge': case 'drain': case 'bell': case 'fed': case 'bull': case 'bear': case 'swan': case 'shot': sound.play(name); break;
      case 'candle': sound.play('candle', 0.9, 1, n - 1); break;
      case 'target': sound.play('target', 0.8, 1, n ? 2 : 0); break;
      case 'plungerPull': case 'targetsUp': sound.play('pull'); break;
      case 'jackpot': case 'superJackpot': case 'multiball': sound.play('jackpot'); sound.play('kaching', 0.9); F.kick(0.8); party(5, 26, 55, 1.4, GREEN); view.scenery.print(name === 'jackpot' ? 1.6 : 4); break;
      case 'promotion': case 'gameOver': sound.play('promotion'); F.kick(0.5); party(4, 24, 45, 1.5); if (name === 'promotion') view.scenery.print(3); break;
      case 'breakout': case 'award': case 'bailout': case 'extraBall': case 'upgrade': sound.play('kaching', 0.8); sound.play('award', 0.6); view.scenery.print(0.8); break;
      case 'bossWake': cry(0.8, 0.7); F.kick(0.8); break;
      case 'bossHit': case 'bossCrit': case 'vault': sound.play(name); break;
      case 'shieldBreak': sound.play('smash'); break;
      case 'stun': sound.play('freeze', 0.8, 0.7); break;
      case 'combo': sound.play('combo', 0.8, 1, Math.min(6, n - 2)); break;
      case 'victory': sound.play('victory'); F.kick(0.8); party(8, 40, 65, 1.6, GREEN); view.scenery.print(8); break;
      case 'saved': sound.play('award', 0.7); break;
      case 'secret': sound.play('secret'); F.kick(0.4); party(6, 34, 50, 1.6, VIOLET); view.scenery.print(3); break;
      case 'zone': if (n === 4) sound.play('splash', 0.7); else if (n === 3) sound.play('gust', 0.4, 1.4); break;
      case 'crane': sound.play('motor'); break;
      case 'bullHit': sound.play('gong', 0.8, 0.9 + n * 0.08); view.board.hitBull(); F.kick(0.25); break;
      case 'bullCharge': sound.play('snort'); sound.play('gong', 0.9, 0.7); view.board.chargeBull(); F.kick(1); party(5, 26, 55, 1.2); view.scenery.print(2); break;
      case 'door': sound.play('door', 0.45); break;
      case 'sonar': sound.play('ping', 0.45); break;
      case 'step': sound.play('target', 0.35, 1, n); break;
      case 'slot': sound.play('award', 0.5); break;
      case 'tunnel': case 'trapdoor': sound.play('tunnel', name === 'tunnel' ? 0.6 : 1); break;
      case 'heli': sound.play('chopper'); view.scenery.landing(); break;
      case 'abyss': sound.play('splash', 0.9, 0.7); break;
      case 'knock': sound.play('gong', 0.5, 0.5 + n * 0.1); break;
    }
    energy += HEAT[name] ?? 0;
    if (name === 'nudge') { F.kick(0.45); }
    if (name === 'gameOver') setTimeout(() => { if (game.phase === 'over') { if (game.practice) menus.practiceOver(game.boss.index, game.practiceWon); else menus.over(game.score, game.rank); } }, 900);
  };

  /* ---------- Main loop ---------- */
  let last = 0, acc = 0;
  let fpsN = 0, fpsT = 0;
  const fpsBox = document.getElementById('fps')!;
  const perf = { frames: 0, work: 0, worst: 0 };
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (contextLost) { last = 0; return; }
    const dt = last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0; const gap = last ? (now - last) / 1000 : 0; last = now;
    const t0 = performance.now();
    slow = Math.max(0, slow - dt);
    if (!paused) { acc += dt * (slow > 0 ? 0.3 : 1); while (acc >= DT) { game.step(); acc -= DT; } }
    if (game.fx.length) react();
    let sp = 0; if (!paused) for (const b of game.world.balls) sp = Math.max(sp, b.speed);
    sound.rolling(sp);
    if (!paused) energy = Math.min(2.5, cool(energy, dt));
    sound.follow(sceneFor(game, energy, paused, game.phase === 'attract' || game.phase === 'over' ? STREET : view.rig.floor));
    view.update(game, paused ? 1 : acc / DT, dt, save.settings.shake); hud.update(game, paused ? 0 : dt);
    view.render();
    const work = performance.now() - t0; perf.frames++; perf.work += work; perf.worst = Math.max(perf.worst, work);
    if (quality.frame(gap)) applyQuality();
    fpsN++; fpsT += gap;
    if (fpsT >= 0.5) { if (save.settings.fps) fpsBox.textContent = `${Math.round(fpsN / fpsT)} fps, ${view.canvas.width} × ${view.canvas.height}`; fpsN = fpsT = 0; }
  };

  applyScreen(); setupView(); await readDisplay();
  sound.volumes(save.settings.sfx, save.settings.music); void sound.init();
  menus.title();
  document.getElementById('loading')!.className = 'done';
  requestAnimationFrame(frame);
  if (testing) Object.assign(window, { __t: { get game() { return game; }, get view() { return view; }, get paused() { return paused; }, menus, hud, quality, perf, save, sound } });
}

main().catch(e => {
  console.error(e);
  const l = document.getElementById('loading')!; l.className = '';
  l.textContent = 'Bull Run Pinball 3D could not start 3D graphics. Update your graphics driver, then try again.';
});
