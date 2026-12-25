import { RANKS } from './rules/scoring';
import { SECRETS } from './rules/secrets';
import { OPTIONS, plainGraphics, type Graphics, type QualitySetting } from './render/quality';

export interface ScoreRow { name: string; score: number; rank: number }
/** follow keeps the ball close; full shows the whole table at once. */
export type CameraSetting = 'follow' | 'full';
export const TEXT_SIZES = { normal: 1, large: 1.2, huge: 1.4 } as const;
export type TextSize = keyof typeof TEXT_SIZES;
export interface Settings {
  sfx: number; music: number; shake: number; quality: QualitySetting; camera: CameraSetting;
  graphics: Graphics;
  /** 0 to 1, with 0.5 as designed. */
  brightness: number;
  /** 0 to 1: how far to pull the picture in from the edges, for TVs that crop it. */
  edge: number;
  text: TextSize; fps: boolean;
}
export interface SaveData { version: 1; scores: ScoreRow[]; settings: Settings; /** Ids of the secrets found so far. */ secrets: string[] }

const HOUSE: ScoreRow[] = [
  ['HEN', 250_000_000, 20], ['WBF', 150_000_000, 17], ['JPX', 90_000_000, 14], ['GKO', 55_000_000, 11], ['RAY', 35_000_000, 9],
  ['AAA', 20_000_000, 7], ['CTH', 12_000_000, 5], ['MJB', 6_000_000, 3], ['LEN', 2_500_000, 1], ['IOU', 1_200, 0],
].map(([name, score, rank]) => ({ name, score, rank }) as ScoreRow);

export const defaults = (): SaveData => ({ version: 1, scores: HOUSE.map(r => ({ ...r })), secrets: [], settings: { sfx: 0.8, music: 0.4, shake: 1, quality: 'auto', camera: 'follow', graphics: plainGraphics(), brightness: 0.5, edge: 0, text: 'normal', fps: false } });

const unit = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

/** Accepts anything, including a damaged file, and always returns usable data. */
export function parseSave(raw: string | null | undefined): SaveData {
  const d = defaults();
  let o: any;
  try { o = JSON.parse(raw ?? ''); } catch { return d; }
  if (!o || typeof o !== 'object') return d;
  const s = o.settings ?? {};
  const graphics = plainGraphics();
  for (const k of Object.keys(OPTIONS) as (keyof Graphics)[]) if ((OPTIONS[k] as readonly unknown[]).includes(s.graphics?.[k])) (graphics as Record<string, string>)[k] = s.graphics[k];
  d.settings = {
    sfx: unit(s.sfx, 0.8), music: unit(s.music, 0.4), shake: unit(s.shake, 1),
    quality: ['auto', 'high', 'medium', 'low'].includes(s.quality) ? s.quality : 'auto',
    camera: s.camera === 'full' ? 'full' : 'follow',
    graphics, brightness: unit(s.brightness, 0.5), edge: unit(s.edge, 0),
    text: s.text === 'large' || s.text === 'huge' ? s.text : 'normal', fps: s.fps === true,
  };
  if (Array.isArray(o.scores)) {
    const rows: ScoreRow[] = o.scores
      .filter((r: any) => r && typeof r.name === 'string' && Number.isFinite(r.score) && r.score >= 0)
      .map((r: any) => ({ name: cleanName(r.name), score: Math.round(r.score), rank: Math.max(0, Math.min(RANKS.length - 1, Math.round(Number(r.rank)) || 0)) }));
    if (rows.length) d.scores = rows.sort((a, b) => b.score - a.score).slice(0, 10);
  }
  if (Array.isArray(o.secrets)) d.secrets = SECRETS.map(q => q.id).filter(id => o.secrets.includes(id));
  return d;
}
export const cleanName = (n: string) => (n.toUpperCase().replace(/[^A-Z0-9]/g, '') + '---').slice(0, 3);
export const qualifies = (s: SaveData, score: number) => score > 0 && (s.scores.length < 10 || score > s.scores[s.scores.length - 1].score);
export function addScore(s: SaveData, row: ScoreRow): number {
  const r = { ...row, name: cleanName(row.name) };
  s.scores.push(r); s.scores.sort((a, b) => b.score - a.score); s.scores.length = Math.min(10, s.scores.length);
  return s.scores.indexOf(r);
}
