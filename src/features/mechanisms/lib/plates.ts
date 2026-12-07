import type { Actor, Gate, Level } from '../../../shared/document';
import { samePoint } from '../../../shared/grid';

export function gatePower(level: Level, actors: readonly Actor[]): Record<Gate, boolean> {
  return {
    A: actors.some(actor => samePoint(actor.position, level.plates.A)),
    B: actors.some(actor => samePoint(actor.position, level.plates.B)),
  };
}
