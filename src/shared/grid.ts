import type { Direction, Point } from './document';

export const vectors: Record<Direction, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function samePoint(a: Point, b: Point) {
  return a.x === b.x && a.y === b.y;
}

export function addDirection(point: Point, direction: Direction): Point {
  const vector = vectors[direction];
  return { x: point.x + vector.x, y: point.y + vector.y };
}

export function withinReach(a: Point, b: Point) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;
}
