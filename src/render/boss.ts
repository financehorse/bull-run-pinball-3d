import type { Boss } from '../rules/boss';
import { Bear } from './bear';
import { Swan, Whale } from './beasts';

/** Whichever boss is up. All three models are built once and shown when needed. */
export class BossModels {
  bear = new Bear(); whale = new Whale(); swan = new Swan();
  get all() { return [this.bear, this.whale, this.swan]; }
  update(b: Boss, x: number, floor: number, z: number, t: number, dt: number): void {
    for (const [m, kind] of [[this.bear, 'bear'], [this.whale, 'whale'], [this.swan, 'swan']] as const) {
      const on = b.active && b.up > 0 && b.def.species === kind; m.group.visible = on; if (on) m.update(b, x, floor, z, t, dt);
    }
  }
}
