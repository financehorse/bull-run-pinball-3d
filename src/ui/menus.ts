import { BOSSES } from '../rules/boss';
import { RANKS, money } from '../rules/scoring';
import { SECRETS } from '../rules/secrets';
import { addScore, qualifies, type CameraSetting, type SaveData, type TextSize } from '../save';
import { OPTIONS, plainGraphics, type Graphics, type QualitySetting } from '../render/quality';

/** The screens the game could be on, and the one it is on. */
export interface DisplayState { full: boolean; here: number; hz: number; list: { id: number; name: string; w: number; h: number; hz: number }[] }

export interface MenuHooks {
  start(): void; practice(boss: number): void; resume(): void; toTitle(): void; quit(): void; changed(): void; click(): void;
  graphicsChanged(): void; screenChanged(): void; fullscreen(): void; useDisplay(id: number): void; display(): DisplayState | null;
  save: SaveData; canQuit: boolean;
}
type Item = [label: string, act: () => void, main?: boolean];

/** Title, pause, settings, help, high scores and game over. Fully usable with keyboard or mouse. */
export class Menus {
  private root = document.getElementById('overlay')!;
  open = '';
  private back: () => void = () => {};
  constructor(private h: MenuHooks) {
    this.root.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button')) h.click(); });
  }
  close(): void { this.open = ''; this.root.className = ''; this.root.replaceChildren(); }
  /** Handles a key while a menu is open. */
  key(e: KeyboardEvent): void {
    if (e.code === 'Escape') { e.preventDefault(); this.back(); return; }
    const typing = (e.target as HTMLElement).id === 'initials', range = (e.target as HTMLInputElement).type === 'range';
    const d = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : !range && !typing && e.code === 'ArrowRight' ? 1 : !range && !typing && e.code === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const f = [...this.root.querySelectorAll<HTMLElement>('button,input')], i = f.indexOf(document.activeElement as HTMLElement);
    // Up and Down move between rows, so a row of choices counts once. Left and Right step through everything.
    const row = (n: number) => f[n]?.closest('.choice') ?? f[n];
    let j = (i + d + f.length) % f.length;
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      while (i >= 0 && j !== i && row(j) === row(i)) j = (j + d + f.length) % f.length;
      j = Math.max(j, 0); const on = f[j]?.closest('.choice')?.querySelector<HTMLElement>('[aria-pressed=true]'); if (on) j = f.indexOf(on);
    }
    f[j]?.focus();
  }
  private card(name: string, title: string, intro: string, items: Item[], back: () => void, body?: HTMLElement): void {
    this.open = name; this.back = back;
    const c = document.createElement('div'); c.className = name === 'title' ? 'card title' : 'card'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', title);
    const h = document.createElement('h1'); h.textContent = title; c.append(h);
    if (intro) { const p = document.createElement('p'); p.textContent = intro; c.append(p); }
    if (body) c.append(body);
    const m = document.createElement('div'); m.className = 'menu';
    for (const [label, act, main] of items) { const b = document.createElement('button'); b.textContent = label; if (main) b.className = 'go'; b.onclick = act; m.append(b); }
    c.append(m); this.root.replaceChildren(c); this.root.className = name === 'graphics' ? 'on side' : name === 'title' ? 'on side title' : 'on';
    (m.querySelector('button.go') as HTMLElement | null ?? m.querySelector('button'))?.focus();
  }

  title(): void {
    const items: Item[] = [['Ring the opening bell', () => this.h.start(), true], ['How to play', () => this.help(() => this.title())], ['Secrets', () => this.secrets(() => this.title())], ['Rich list', () => this.scores(() => this.title())], ['Settings', () => this.settings(() => this.title(), true)]];
    if (this.h.canQuit) items.push(['Quit', () => this.h.quit()]);
    this.card('title', 'Bull Run Pinball 3D', '', items, () => {});
  }
  practice(back: () => void): void {
    const about = ['the first bear', 'down in the Dark Pool', 'he builds walls', 'up on the Rooftop', 'the last bear'];
    this.card('practice', 'Boss practice', 'Go straight to a fight. Nothing is recorded.', [...BOSSES.map((b, i): Item => [`${b.name}: ${about[i]}`, () => this.h.practice(i), i === 0]), ['Back', back]], back);
  }
  /** Counts what has been found, with a clue for everything that has not. */
  secrets(back: () => void): void {
    const has = new Set(this.h.save.secrets), box = document.createElement('ol'); box.className = 'secrets';
    for (const s of SECRETS) { const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('span'), on = has.has(s.id); li.className = on ? 'found' : ''; b.textContent = on ? s.name : '?'; p.textContent = on ? s.line : s.clue; li.append(b, p); box.append(li); }
    this.card('secrets', 'Secrets', has.size === SECRETS.length ? 'All twelve. The ball has turned to gold.' : `${has.size} of ${SECRETS.length} found. Here is a clue for each of the rest.`, [['Back', back, true]], back, box);
  }
  practiceOver(boss: number, won: boolean): void {
    const title = () => this.h.toTitle();
    this.card('over', won ? 'Boss defeated' : 'The boss wins', won ? `${BOSSES[boss].name} will not be back today.` : `${BOSSES[boss].name} is still standing.`, [['Fight again', () => this.h.practice(boss), true], ['Play the full game', () => this.h.start()], ['Title screen', title]], title);
  }
  pause(): void {
    this.card('pause', 'Market paused', '', [['Resume', () => this.h.resume(), true], ['How to play', () => this.help(() => this.pause())], ['Secrets', () => this.secrets(() => this.pause())], ['Settings', () => this.settings(() => this.pause())], ['End game', () => this.h.toTitle()]], () => this.h.resume());
  }
  help(back: () => void): void {
    const t = document.createElement('table'); t.className = 'keys';
    const rows: [string[], string][] = [
      [['Z', '/'], 'All 14 flippers, on every floor. Left and Right arrows work too.'], [['Space'], 'Hold to pull the plunger, release to launch'], [['X', '.', 'Up'], 'Nudge the table. Too much will tilt it.'], [['C'], 'Camera: follow the ball, or show the whole table'], [['P', 'Esc'], 'Pause'], [['F11'], 'Full screen'],
    ];
    for (const [k, d] of rows) { const r = t.insertRow(), a = r.insertCell(); for (const x of k) { const e = document.createElement('kbd'); e.textContent = x; a.append(e); } r.insertCell().textContent = d; }
    const box = document.createElement('div'); box.append(t);
    for (const s of ['Follow the assignment on the left: lit arrows show where to shoot, and the small map turns gold where they are. Every fourth stage is a boss.', 'The Trading Floor is at the front, then Midtown, then the Penthouse. Ramps and lifts climb to the glass Rooftop. The Fed has a trapdoor down to the Dark Pool. Only the Trading Floor can lose your ball.', 'Five multiballs: the Fed after five green candlesticks, three deposits in the Vault, two dives into the Abyss, I-P-O then the Helipad, and C-R-A-S-H then the Golden Bull.', 'Fighting a boss: hit him, or make any lit shot. He is open for double damage right after he attacks. Flip as the ring turns gold to bat margin calls back.']) {
      const p = document.createElement('p'); p.textContent = s; p.style.cssText = 'margin-top:.7em;color:#b7c9c3'; box.append(p);
    }
    this.card('help', 'How to play', '', [['Back', back, true]], back, box);
  }
  scores(back: () => void, me = -1): void {
    const t = document.createElement('table');
    this.h.save.scores.forEach((s, i) => { const r = t.insertRow(); if (i === me) r.className = 'me'; for (const v of [String(i + 1), s.name, money(s.score), RANKS[s.rank]]) r.insertCell().textContent = v; });
    this.card('scores', 'Rich list', '', me >= 0 ? [['Play again', () => this.h.start(), true], ['Title screen', () => this.h.toTitle()]] : [['Back', back, true]], back, t);
  }
  /** Adds a labelled slider that runs from 0 to 1. */
  private slider(box: HTMLElement, label: string, key: 'sfx' | 'music' | 'shake' | 'brightness' | 'edge', changed: () => void): void {
    const s = this.h.save.settings, l = document.createElement('label'), i = document.createElement('input'); l.textContent = label; l.htmlFor = i.id = 'set-' + key;
    i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.05'; i.value = String(s[key]); i.oninput = () => { s[key] = +i.value; changed(); }; box.append(l, i);
  }
  /** Adds a labelled row of buttons, one of them pressed. */
  private choice<T>(box: HTMLElement, label: string, options: (readonly [T, string])[], now: T | undefined, pick: (v: T) => void): void {
    const l = document.createElement('span'), c = document.createElement('div'); l.textContent = label; c.className = 'choice'; c.setAttribute('role', 'group'); c.setAttribute('aria-label', label);
    for (const [v, name] of options) {
      const b = document.createElement('button'); b.textContent = name; b.setAttribute('aria-pressed', String(v === now));
      b.onclick = () => { for (const o of c.children) o.setAttribute('aria-pressed', String(o === b)); pick(v); }; c.append(b);
    }
    box.append(l, c);
  }
  /** Boss practice is offered only from the title screen, since starting it would end a game in progress. */
  settings(back: () => void, fromTitle = false): void {
    const s = this.h.save.settings, box = document.createElement('div'), again = () => this.settings(back, fromTitle); box.className = 'set';
    this.slider(box, 'Sound effects', 'sfx', this.h.changed); this.slider(box, 'Music', 'music', this.h.changed); this.slider(box, 'Shake and flashes', 'shake', this.h.changed);
    this.choice<CameraSetting>(box, 'Camera', [['follow', 'Follow the ball'], ['full', 'Whole table']], s.camera, v => { s.camera = v; this.h.changed(); });
    this.card('settings', 'Settings', '', [['Graphics', () => this.graphics(again)], ['Screen and TV', () => this.screen(again)], ...(fromTitle ? [['Boss practice', () => this.practice(again)] as Item] : []), ['Back', back, true]], back, box);
  }
  /** Sits to one side with the table in full view, so every change can be seen as it is made. */
  graphics(back: () => void): void {
    const s = this.h.save.settings, g = s.graphics, box = document.createElement('div'), changed = this.h.graphicsChanged; box.className = 'set';
    const cap = (v: string) => v[0].toUpperCase() + v.slice(1);
    this.choice<QualitySetting>(box, 'Preset', (['auto', 'high', 'medium', 'low'] as const).map(q => [q, cap(q)] as const), s.quality, v => { s.quality = v; changed(); });
    const row = <K extends keyof Graphics>(label: string, key: K, order: readonly Graphics[K][]) => this.choice<Graphics[K]>(box, label, order.map(v => [v, cap(v)] as const), g[key], v => { g[key] = v; changed(); });
    row('Bloom', 'bloom', OPTIONS.bloom); row('Shadows', 'shadows', OPTIONS.shadows); row('Edge smoothing', 'smoothing', OPTIONS.smoothing);
    row('Resolution', 'resolution', OPTIONS.resolution); row('Sparks', 'sparks', ['off', 'few', 'normal', 'extra']);
    this.slider(box, 'Brightness', 'brightness', changed);
    this.choice<boolean>(box, 'Frame rate', [[false, 'Hide'], [true, 'Show']], s.fps, v => { s.fps = v; this.h.screenChanged(); });
    const reset = () => { s.quality = 'auto'; s.graphics = plainGraphics(); s.brightness = 0.5; changed(); this.graphics(back); };
    this.card('graphics', 'Graphics', 'The preset decides anything you leave on Preset.', [['Reset graphics', reset], ['Back', back, true]], back, box);
  }
  private screenBack: () => void = () => {};
  screen(back: () => void): void {
    this.screenBack = back;
    const s = this.h.save.settings, d = this.h.display(), box = document.createElement('div'); box.className = 'set';
    if (d && d.list.length > 1) this.choice<number>(box, 'Show the game on', d.list.map(x => [x.id, `${x.name}, ${x.w} × ${x.h}${x.hz ? `, ${x.hz} Hz` : ''}`] as const), d.here, id => this.h.useDisplay(id));
    this.choice<boolean>(box, 'Full screen', [[true, 'On'], [false, 'Off']], !!d?.full, v => { if (v !== !!this.h.display()?.full) this.h.fullscreen(); });
    this.choice<TextSize>(box, 'Text size', [['normal', 'Normal'], ['large', 'Large'], ['huge', 'Extra large']], s.text, v => { s.text = v; this.h.screenChanged(); });
    this.slider(box, 'Edge margin', 'edge', this.h.screenChanged);
    const tip = document.createElement('p'); tip.className = 'tip';
    tip.textContent = 'If the TV cuts off the edges, raise the edge margin until the whole ticker shows. If the flippers feel late, turn on Game Mode on the TV.'; box.append(tip);
    this.card('screen', 'Screen and TV', '', [['Back', back, true]], back, box);
  }
  /** A screen was plugged in, unplugged or switched. */
  displayChanged(): void { if (this.open === 'screen') this.screen(this.screenBack); }
  over(score: number, rank: number): void {
    const f = document.createElement('div'), n = document.createElement('div'); n.className = 'final'; n.textContent = money(score); f.append(n);
    const intro = rank === RANKS.length - 1 ? 'You beat the Great Bear. You retire as a Wall Street Legend.' : `You retire as ${/^[AEI]/.test(RANKS[rank]) ? 'an' : 'a'} ${RANKS[rank]}.`;
    const title = () => this.h.toTitle();
    if (!qualifies(this.h.save, score)) { this.card('over', 'Market closed', intro, [['Play again', () => this.h.start(), true], ['Title screen', title]], title, f); return; }
    const p = document.createElement('p'); p.textContent = 'You made the rich list. Enter your initials.'; p.style.cssText = 'margin:.6em 0;color:#ffbe3d';
    const i = document.createElement('input'); i.id = 'initials'; i.maxLength = 3; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Your initials');
    i.oninput = () => { i.value = i.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
    const done = () => { const at = addScore(this.h.save, { name: i.value || 'YOU', score, rank }); this.h.changed(); this.scores(title, at); };
    i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(); } };
    f.append(p, i);
    this.card('over', 'Market closed', intro, [['Sign the list', done, true]], done, f);
    i.focus();
  }
}
