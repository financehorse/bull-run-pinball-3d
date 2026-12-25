/**
 * The single definition of the table, gathered from one file per floor. Physics and graphics both
 * read it, so what you see is always what the ball hits.
 */
export * from './base';
export * from './street';
export * from './upper';
import { post, onFloor, STREET, ROOFTOP, DARKPOOL, PENTHOUSE, MIDTOWN, TRADING, type BumperDef, type FlipperDef, type InsertDef, type PocketDef, type RailDef, type RotorDef, type SensorDef, type Zone } from './base';
import { DOOR, streetBumpers, streetFlippers, streetLights, streetPockets, streetRails, streetSensors } from './street';
import { poolBumpers, poolFlippers, poolLights, poolPockets, roofBumpers, roofFlippers, roofLights, roofPockets, SONAR, upperRails, upperSensors } from './upper';

export const FLIPPERS: FlipperDef[] = [...streetFlippers, ...roofFlippers, ...poolFlippers];
export const BUMPERS: BumperDef[] = [...streetBumpers, ...roofBumpers, ...poolBumpers];
export const POCKETS: PocketDef[] = [...streetPockets, ...roofPockets, ...poolPockets];
export const RAILS: RailDef[] = [...streetRails, ...upperRails];
export const SENSORS: SensorDef[] = [...streetSensors, ...upperSensors];
export const INSERTS: InsertDef[] = [...streetLights, ...roofLights, ...poolLights];
export const ROTORS: RotorDef[] = [DOOR, SONAR];
/** The main pair of flippers in each district, as positions in FLIPPERS. */
export const PAIRS: Record<Zone, [number, number]> = { [TRADING]: [0, 1], [MIDTOWN]: [4, 5], [PENTHOUSE]: [7, 8], [ROOFTOP]: [10, 11], [DARKPOOL]: [12, 13] };
BUMPERS.forEach((b, i) => { onFloor(b.floor); post(b.x, b.y, b.r, { id: 'bumper' + i, kick: b.kick, style: 'hidden', surf: { e: 0.6, mu: 0.05 }, h: 3.6 }); });
onFloor(STREET);
/** The number at the end of an id, such as 12 for bumper12, or -1. */
export const idNumber = (id: string): number => { const m = /\d+$/.exec(id); return m ? +m[0] : -1; };
