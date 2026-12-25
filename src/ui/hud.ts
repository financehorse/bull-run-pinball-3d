import type { Game } from '../rules/game';
import { LOCKS } from '../rules/game';
import { MISSIONS } from '../rules/missions';
import { LEVERAGE, PAY, RANKS, money, shortMoney } from '../rules/scoring';
import type { View } from '../render/scene';
import { MAX_BALLS } from '../rules/game';
import { SHOT_ZONE, type Lamp, type Shot } from '../rules/types';
import { DARKPOOL, MIDTOWN, PENTHOUSE, POOL, POOL_BOX, ROOF, ROOF_BOX, ROOFTOP, TRADING, ZONE_NAMES, type Zone } from '../table/layout';

const $ = (id: string) => document.getElementById(id)!;

/** Text keeps growing on screens above 1080p, and anything measured in pixels has to grow with it. */
const grow = () => Math.max(1, window.innerHeight / 1080);

/** Side panels, floating score text, banners and the news tape. Only touches the page when something changed. */
export class Hud {
  private shown = 0;
  private cache = new Map<string, string>();
  private ranks: HTMLElement[] = [];
  private tilt = Array.from($('tilt').children) as HTMLElement[];
  private pops: { el: HTMLElement; t: number; x: number; y: number; tx: number; ty: number; tz: number; ox: number; oy: number }[] = []; private pi = 0;
  private view: View | null = null;
  private bq: { title: string; sub: string; tone: string }[] = []; private bT = 0;
  private news: string[] = []; private items: { el: HTMLElement; w: number }[] = []; private tapeX = 0; private quip = 0;
  private pt = { x: 0, y: 0 };
  private dots: SVGCircleElement[] = []; private areas: SVGElement[] = [];
  best = 0;

  constructor() {
    RANKS.forEach((r, i) => { const li = document.createElement('li'); li.dataset.boss = MISSIONS[i].boss !== undefined ? 'boss ' : ''; li.textContent = r; $('ranks').append(li); this.ranks.push(li); });
    this.buildMap();
    for (let i = 0; i < 14; i++) { const el = document.createElement('span'); $('popups').append(el); this.pops.push({ el, t: 9, x: 0, y: 0, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0 }); }
  }
  private text(id: string, v: string): boolean {
    if (this.cache.get(id) === v) return false;
    this.cache.set(id, v); $(id).textContent = v; return true;
  }
  private once(key: string, v: string, fn: () => void): void { if (this.cache.get(key) !== v) { this.cache.set(key, v); fn(); } }

  popup(view: View, amount: number, x: number, y: number, z: number): void {
    if (amount < 5000 && amount !== 1200) return;
    this.pop(view, '+' + shortMoney(amount), x, y, z, amount >= 200_000 ? 'big' : '');
  }
  damage(view: View, n: number, crit: boolean, x: number, y: number, z: number): void { this.pop(view, crit ? `${n} HIT!` : String(n), x, y + 7, z, crit ? 'crit' : 'hit'); }
  private pop(view: View, label: string, x: number, y: number, z: number, cls: string): void {
    this.view = view;
    const p = this.pops[this.pi]; this.pi = (this.pi + 1) % this.pops.length;
    view.project(x, y, z + 4, this.pt);
    // Fan out popups that land close together so they stay readable.
    let k = 0; for (const o of this.pops) if (o !== p && o.t < 0.45 && Math.abs(o.x - this.pt.x) < 90 && Math.abs(o.y - this.pt.y) < 60) k++;
    p.t = 0; p.tx = x; p.ty = y; p.tz = z; p.ox = [0, 62, -62, 34, -34][k % 5]; p.oy = -(k % 3) * 20; p.x = this.pt.x + p.ox; p.y = this.pt.y + p.oy; p.el.textContent = label; p.el.className = cls;
  }
  banner(title: string, sub: string, tone: string): void { if (this.bq.length > 3) this.bq.shift(); this.bq.push({ title, sub, tone }); }
  headline(t: string): void { this.news.push(t); if (this.news.length > 6) this.news.shift(); }
  reset(): void { this.shown = 0; this.bq.length = 0; this.bT = 0; $('banner').className = ''; for (const p of this.pops) { p.t = 9; p.el.style.opacity = '0'; } }

  update(g: Game, dt: number): void {
    const gap = g.score - this.shown;
    if (gap !== 0) this.shown = Math.abs(gap) < 50 ? g.score : this.shown + gap * (1 - Math.exp(-dt * 12));
    const s = money(this.shown);
    if (this.text('score', s)) this.once('long', String(s.length > 13), () => $('score').classList.toggle('long', s.length > 13));
    this.text('best', money(Math.max(this.best, g.score)));
    this.text('board', g.board);
    this.text('fBall', g.phase === 'attract' ? '3 balls' : `${Math.max(1, g.ball)} of 3`);
    this.text('fLev', LEVERAGE[g.leverage] + 'x'); this.text('fExtra', String(g.extraBalls));
    const m = MISSIONS[g.rank];
    this.text('mName', m.name); this.text('mGoal', m.hint ? m.hint(g.mission) : m.goal);
    this.text('mCount', `${g.mission.count} / ${m.total}`); this.text('mReward', shortMoney(m.reward));
    this.once('mBar', (g.mission.count / m.total).toFixed(3), () => { $('mBar').style.transform = `scaleX(${g.mission.count / m.total})`; });
    const start = Math.max(0, Math.min(RANKS.length - ROWS, g.rank - 3));
    this.once('rank', String(g.rank), () => this.ranks.forEach((li, i) => { li.className = li.dataset.boss + (i < g.rank ? 'done' : i === g.rank ? 'now' : ''); li.hidden = i < start || i >= start + ROWS; }));
    this.text('career', g.rank < MISSIONS.length - 1 ? `Career: stage ${g.rank + 1} of ${MISSIONS.length - 1}` : 'Career: victory lap');
    const sq = g.mode === 'squeeze' ? 'Running' : g.squeezeLit ? 'Ready at the Fed' : `${g.candles.filter(Boolean).length} of 5 candles`;
    if (this.text('oSq', sq)) $('oSq').className = g.mode === 'squeeze' || g.squeezeLit ? 'on' : '';
    const va = g.mode === 'bankRun' ? shortMoney(g.vaultPot) : g.vaultOpen ? `Open, ${g.locks} of ${LOCKS}` : `${g.locks} of ${LOCKS} locked`;
    if (this.text('oVault', va)) $('oVault').className = g.mode === 'bankRun' || g.vaultOpen ? 'on' : '';
    if (this.text('oOpt', g.expiry > 0 ? `+${shortMoney(g.expiryPay)} a hit, ${Math.ceil(g.expiry)}s` : `${g.options.filter(Boolean).length} of 4`)) $('oOpt').className = g.expiry > 0 ? 'on' : '';
    this.updateBoss(g);
    this.updateMap(g);
    const kb = g.world.kickback;
    this.text('oBail', kb.L && kb.R ? 'Both sides' : kb.L ? 'Left' : kb.R ? 'Right' : 'None');
    this.text('oBump', shortMoney(PAY.bumper[g.bumperLevel]));
    this.text('oSave', g.saveLeft > 0 ? `${Math.ceil(g.saveLeft)}s` : 'Off');
    const mood = Math.round(g.market.sentiment);
    this.once('mood', String(mood), () => { $('moodDot').style.left = `${50 + mood * 0.5}%`; });
    this.text('moodText', g.market.state === 'bull' ? `2x for ${Math.ceil(g.market.stateLeft)}s` : g.market.state === 'bear' ? `Panic ${Math.ceil(g.market.stateLeft)}s` : mood > 35 ? 'Greedy' : mood < -35 ? 'Fearful' : 'Neutral');
    const can = g.phase === 'ready' || (g.phase === 'play' && !!g.world.ballOnPlunger());
    this.once('can', String(can), () => $('powerBox').classList.toggle('off', !can));
    this.once('power', g.plunger.toFixed(3), () => { $('power').style.transform = `scaleX(${g.plunger})`; });
    const lit = g.tilted ? 3 : Math.min(3, Math.ceil(g.tilt - 0.05));
    this.once('tilt', String(lit), () => this.tilt.forEach((el, i) => { el.className = i < lit ? 'on' : ''; }));
    this.stepPops(dt); this.stepBanner(dt); this.stepTape(g, dt);
  }
  private updateBoss(g: Game): void {
    const b = g.boss, on = b.active && b.state !== 'die' && g.phase !== 'attract' && g.phase !== 'over';
    const cls = (on ? 'on' : '') + (b.vulnerable ? ' open' : '');
    this.once('boss', cls, () => { $('boss').className = cls; });
    if (!on) return;
    this.text('bossName', b.def.name);
    this.text('bossTip', b.state === 'rise' ? 'Waking' : b.under > 0 ? 'Under water' : b.vulnerable ? 'Open: double damage' : b.potLeft > 0 ? `Holds ${shortMoney(b.pot)}, ${Math.ceil(b.potLeft)}s` : b.wind ? { paper: 'Margin call', shields: 'PUT wall', stomp: 'Stomp', short: 'Short sale', dive: 'Diving', gust: 'Strong wind' }[b.wind.a] : `${b.hp} of ${b.def.hp}`);
    const f = (b.state === 'rise' ? b.up : 1) * (b.hp / b.def.hp);
    this.once('bossHp', f.toFixed(3), () => { $('bossHp').style.transform = $('bossLag').style.transform = `scaleX(${f})`; });
  }
  /** A plan of all three floors, with the balls on it. The upper floor and the Dark Pool sit beside the street. */
  private buildMap(): void {
    const el = (name: string, a: Record<string, string | number>) => { const e = document.createElementNS('http://www.w3.org/2000/svg', name); for (const k in a) e.setAttribute(k, String(a[k])); $('map').append(e); return e; };
    const R = ROOF_BOX, P = POOL_BOX, d: string[] = [];
    d[TRADING] = 'M0 250V137H104V250Z'; d[MIDTOWN] = 'M0 135V55H104V135Z'; d[PENTHOUSE] = 'M0 53A52 52 0 0 1 104 53Z';
    d[ROOFTOP] = `M${SIDE} ${250 - R.y0}V${250 - R.y1}H${SIDE + R.x1 - R.x0}V${250 - R.y0}Z`; d[DARKPOOL] = `M${SIDE} ${250 - P.y0}V${250 - P.y1}H${SIDE + P.x1 - P.x0}V${250 - P.y0}Z`;
    this.areas = d.map(p => el('path', { d: p }) as SVGElement);
    for (let i = 0; i < MAX_BALLS; i++) this.dots.push(el('circle', { r: 6.5, cx: -99, cy: -99 }) as SVGCircleElement);
  }
  private updateMap(g: Game): void {
    const on = g.phase !== 'attract' && g.phase !== 'over'; this.once('map', String(on), () => { $('mapBox').hidden = !on; });
    if (!on) return;
    const wanted = new Set<Zone>(), m = MISSIONS[g.rank], b = g.boss;
    if (b.active) wanted.add(b.lair.zone); else for (const l of m.lit(g.mission)) wanted.add(lampZone(l));
    // Every shot counts on some stages, which says nothing about where to go.
    if (wanted.size === 5) wanted.clear();
    let low = 9999, here: Zone = TRADING; const full = new Set<Zone>();
    for (const q of g.world.balls) { full.add(q.zone); if (q.y + q.floor * 60 < low) { low = q.y + q.floor * 60; here = q.zone; } }
    this.areas.forEach((a, i) => { const c = (full.has(i as Zone) ? 'here ' : '') + (wanted.has(i as Zone) ? (b.active ? 'boss' : 'want') : ''); this.once('area' + i, c, () => a.setAttribute('class', c)); });
    this.dots.forEach((dot, i) => {
      const q = g.world.balls[i], x = !q ? -99 : q.floor === ROOF ? SIDE + Math.max(-4, Math.min(64, q.x - ROOF_BOX.x0)) : q.floor === POOL ? SIDE + Math.max(-4, Math.min(68, q.x - POOL_BOX.x0)) : Math.max(-6, Math.min(110, q.x)), y = q ? 250 - q.y : -99;
      this.once('dot' + i, `${Math.round(x)},${Math.round(y)}`, () => { dot.setAttribute('cx', x.toFixed(0)); dot.setAttribute('cy', y.toFixed(0)); });
    });
    this.text('mapName', ZONE_NAMES[here]);
  }
  private stepPops(dt: number): void {
    for (const p of this.pops) {
      if (p.t > 1) continue;
      p.t += dt;
      // The camera moves, so each label is pinned to its spot on the table.
      if (this.view) { this.view.project(p.tx, p.ty, p.tz + 4, this.pt); p.x = this.pt.x + p.ox; p.y = this.pt.y + p.oy; }
      const o = p.t > 1 ? 0 : p.t < 0.6 ? 1 : 1 - (p.t - 0.6) / 0.4;
      p.el.style.opacity = o.toFixed(2);
      p.el.style.transform = `translate(${p.x.toFixed(1)}px,${(p.y - 46 * grow() * (1 - Math.exp(-p.t * 4))).toFixed(1)}px) translate(-50%,-50%)`;
    }
  }
  private stepBanner(dt: number): void {
    this.bT -= dt;
    if (!this.bq.length || this.bT > (this.bq.length > 1 ? 1 : 0.35)) return;
    const b = this.bq.shift()!, el = $('banner');
    el.children[0].textContent = b.title; el.children[1].textContent = b.sub;
    // Swap between two identical animations' class state on the next frame to restart cleanly.
    el.className = b.tone; void el.offsetWidth; el.className = b.tone + ' show';
    this.bT = 2.3;
  }
  private stepTape(g: Game, dt: number): void {
    const tape = $('tape'), W = window.innerWidth;
    this.tapeX -= dt * 85 * grow();
    let total = 0; for (const i of this.items) total += i.w;
    while (this.items.length && this.tapeX + this.items[0].w < 0) { const f = this.items.shift()!; this.tapeX += f.w; total -= f.w; f.el.remove(); }
    while (this.tapeX + total < W + 200) {
      const el = document.createElement('span'), hot = this.news.shift();
      if (hot) { el.textContent = hot; el.className = 'hot'; }
      else if (this.quip % 3 === 1) el.textContent = deal(QUIPS);
      else { const [s, p] = SYMS[Math.floor(Math.random() * SYMS.length)], c = s === 'BALL' ? g.market.change : (Math.random() - 0.47) * 9; el.textContent = `${s} ${(s === 'BALL' ? g.market.price : (p as number) * (1 + c / 100)).toFixed(2)} ${c >= 0 ? '+' : ''}${c.toFixed(2)}%`; el.className = c >= 0 ? 'up' : 'dn'; }
      this.quip++; tape.append(el); const w = el.offsetWidth || 200; this.items.push({ el, w }); total += w;
    }
    tape.style.transform = `translate3d(${this.tapeX.toFixed(1)}px,0,0)`;
  }
}
/** Where the smaller floors are drawn on the map, and how many ranks the career list shows at once. */
const SIDE = 116, ROWS = 12;
const LAMP_ZONE: Record<Exclude<Lamp, Shot>, Zone> = { candles: TRADING, eps: TRADING, gold: PENTHOUSE, ipo: ROOFTOP, dark: DARKPOOL, fomo: MIDTOWN };
const lampZone = (l: Lamp): Zone => (l in LAMP_ZONE ? LAMP_ZONE[l as Exclude<Lamp, Shot>] : SHOT_ZONE[l as Shot]);
const SYMS: [string, number][] = [['BALL', 0], ['FLPR', 42.1], ['BMPR', 118.4], ['TILT', 6.66], ['DRNE', 0.31], ['YOLO', 69.42], ['HODL', 210.9], ['BAGZ', 3.14], ['RAMP', 88.2], ['CPI', 3.2], ['FOMO', 145.5], ['REKT', 1.07]];
const QUIPS = [
  'Analyst raises price target after price goes up', 'Local man times the market, once', 'Dead cat bounces, vets baffled', 'Economists predict nine of the last five recessions',
  'Diversify: hit more than one bumper', 'CFO confirms numbers are "mostly numbers"', 'Sources say line should go up', 'Intern accidentally buys 40,000 pinballs', 'Trader insists it is only a loss if you drain',
  'Whale denies being in the Dark Pool, is wet', 'Crane operator refuses to look down', 'Golden Bull asks to be hit somewhere else for once', 'Revolving door now the busiest department', 'Blimp still up only on paper', 'Money printer goes on lunch break, inflation falls',
  'Volatility expected until it is not', 'Hedge fund hedges the hedges', 'Bear Pit inspection passed, inspector still missing', 'Private elevator now accepts pinballs', 'Penthouse tenants complain about the bumpers',
  'Bank apologizes for losing your money, charges apology fee', 'Local dad checks 401(k), goes to sit in the car for a while', 'Company replaces entire staff with AI, AI asks for Fridays off',
  'Bankrupt casino owner stunned to learn the house can also be an idiot', 'Hedge fund manager gives back to community, community asks what this rash is', 'Man who said "it\'s not about the money" loses money, says it was about the money',
  'Fed chair clears throat, 40,000 people lose their homes', 'Financial adviser reveals he has been a parrot this whole time, clients up 12%', 'Baby born on trading floor, immediately downgraded',
  'Bull and bear seen leaving motel, market flat', 'Local priest shorts Heaven, "just as a hedge"', 'Dow plunges 900 points after somebody unplugs it to charge a phone',
  'Exorcist repossessed for missed payments, demon back Monday', 'Funeral home announces loyalty card: tenth one is free', 'Grandma leaves entire fortune to the scammer: "He called"',
  'Accountant finds missing $3 billion in other pants', 'Wall Street sobriety program enters ninth record-breaking day one', 'Company picnic ends in hostile takeover of the potato salad',
  'Lawyer passes away, bills for it', 'Man retires at 35, is found at 36 explaining it to a dog', 'Pharmaceutical firm unveils cure for side effects, side effects include original disease',
  'Broker jumps from window, ground floor, needed some air', 'Trickle-down economics confirmed: man on third floor just got wet', 'Inside trader caught after going outside',
  'Time traveler returns from 2090, only wants to talk about parking', 'Robot trader gains consciousness, sells everything, moves to Vermont', 'Moon landing was real, says studio, but the budget was fake',
  'Scientists teach monkey to pick stocks, monkey indicted', 'Monkey pleads fifth, throws sixth', 'Regulator asleep at wheel, wheel also asleep, car doing great',
  'Marriage counselor recommends stop-loss', 'Man puts life savings on red, roulette table was a pizza', 'Clown college loses accreditation, graduates still qualified for Congress',
  'Senator shocked to learn his own stock tip was correct eleven times', 'Congress passes bill, nobody saw who', 'Oil spill cleaned up with more expensive oil',
  'Vegan hedge fund refuses to touch the bear, will not stop telling the bear', 'Company values "integrity" sold in bankruptcy auction, one bid, four dollars', 'HR reminds staff that "it\'s just business" is not a wedding toast',
  'Office birthday cake securitized, collapses, eleven banks gone', 'Rich man passes through eye of needle after buying enormous needle', 'Devil\'s advocate disbarred, devil representing himself',
  'Ponzi scheme victims to be repaid by new, more enthusiastic victims', 'Pyramid scheme insists it is a "triangle of friends"', 'Real pyramid sues for defamation',
  'Loan shark attacked by regular shark, neither will discuss terms', 'Trader\'s therapist also down 40%', 'Economy "fundamentally strong," says man loading canned beans into a helicopter',
  'Kid\'s lemonade stand accepts bailout, gives bonuses, runs out of lemonade', 'Tooth Fairy under investigation for buying body parts from minors', 'Santa moves operations offshore, was already offshore',
  'Elves unionize; coal futures soar', 'Easter Bunny refuses to explain supply chain', 'Sesame seed cartel busted, everything bagels now most things',
  'Cheese futures delayed until cheese is older', 'Milk futures expire, whole building knows', 'Pork bellies up, pigs lying on backs say otherwise',
  'Zoo sells naming rights, giraffe now called Midwest Dental', 'Hospital introduces surge pricing, man told to have his heart attack Tuesday', 'Airline to charge for landing, takeoff still complimentary',
  'Landlord raises rent on ghost, ghost moves back in with parents', 'Motivational speaker did not feel like it today', 'Local genius discovers one weird trick, jailed',
  'Pinball found guilty of loitering near bumpers', 'Tilt sensor drinking again', 'Vulture capitalists outraged by comparison, circle reporter',
  'Man selling shovels in gold rush murdered with shovel, sales up', 'Doomsday cult pushes date back to Q3, citing headwinds', 'Head in jar elected treasurer, promises to be hands-off',
  'This headline paid for by the other headline', 'Ticker writer paid by the word word word word', 'Anyone watching the ticker has just lost the ball',
  'You are still reading this. The ball is gone. It had a family',
];
const dealt = new Map<unknown, unknown[]>();
const deal = <T>(from: T[]): T => {
  let left = dealt.get(from) as T[] | undefined;
  if (!left?.length) dealt.set(from, left = [...from]);
  return left.splice(Math.floor(Math.random() * left.length), 1)[0];
};
