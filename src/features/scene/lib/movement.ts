import type { Gate, Level, Outcome, Point } from '../../../shared/document';
import { samePoint } from '../../../shared/grid';

export function obstruction(
  level: Level,
  gates: Record<Gate, boolean>,
  target: Point,
): Outcome | undefined {
  if (level.map[target.y]?.[target.x] !== '.') return { kind: 'wall' };
  for (const gate of ['A', 'B'] as const) {
    if (samePoint(level.gates[gate], target) && !gates[gate]) {
      return { kind: 'gate', gate };
    }
  }
}
