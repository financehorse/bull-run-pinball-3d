import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHOTS } from '../src/rules/types';
import { shotMap } from './aim';

/** Every shot, and the flipper that is meant to make it. */
const FROM: Record<string, string[]> = {
  L: ['rampR', 'orbitR', 'fed', 'candle0', 'candle2', 'candle4', 'call0'], R: ['rampL', 'orbitL', 'fed', 'eps0', 'eps1', 'eps2', 'put0'], TL: ['subN', 'call1'], TR: ['elevator', 'put1'],
  ML: ['moonshot', 'crate0', 'crate2', 'bull'], MR: ['corkscrew', 'door', 'bull', 'fomo1'], PL: ['vault'], PR: ['gold0', 'gold1', 'gold2', 'gold3'], PS: ['skybridge'],
  RL: ['coaster', 'helipad'], RR: ['ipo0', 'ipo1', 'ipo2', 'helipad'], DL: ['abyss', 'dark2', 'dark3', 'sonar', 'hollow'], DR: ['hatch', 'abyss', 'dark0', 'dark1'],
};
const made = new Set<string>();
for (const [id, want] of Object.entries(FROM)) test(`flipper ${id} reaches ${want.join(', ')}`, () => {
  const { hits } = shotMap(id, true); for (const w of want) { assert.ok((hits.get(w) ?? 0) >= 2, `${w}: ${hits.get(w) ?? 0}`); made.add(w === 'subN' ? 'subway' : w); }
});
test('the crane can be reached once its crates are gone', () => {
  const { hits } = shotMap('ML', true, w => w.setEnabled('crate', false)); assert.ok((hits.get('crane') ?? 0) >= 4, `${hits.get('crane')}`); made.add('crane');
});
test('no scoring shot is left without a flipper that can make it', () => { assert.deepEqual(SHOTS.filter(s => !made.has(s)), []); });
