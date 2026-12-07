import type { Direction, Gate, Level, Point } from '../../../shared/document';
import { addDirection, samePoint } from '../../../shared/grid';
import { obstruction } from './movement';

export function routeTo(
  level: Level,
  gates: Record<Gate, boolean>,
  from: Point,
  target: Point,
): Direction[] | null {
  const visited = new Set([key(from)]);
  const queue: { position: Point; steps: Direction[] }[] = [{ position: from, steps: [] }];
  const directions = ['up', 'right', 'down', 'left'] as const;
  for (const { position, steps } of queue) {
    if (samePoint(position, target)) return steps;
    for (const direction of directions) {
      const next = addDirection(position, direction);
      if (visited.has(key(next)) || obstruction(level, gates, next)) continue;
      visited.add(key(next));
      queue.push({ position: next, steps: [...steps, direction] });
    }
  }
  return null;
}

function key(point: Point) {
  return point.y + ':' + point.x;
}
