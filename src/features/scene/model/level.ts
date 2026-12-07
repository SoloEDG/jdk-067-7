import type { Level } from '../../../shared/document';

export const station: Level = {
  name: '双门中继站',
  map: [
    '#############',
    '#....#...#..#',
    '#....#...#..#',
    '#....#...#..#',
    '#...........#',
    '#....#...#..#',
    '#....#...#..#',
    '#....#...#..#',
    '#############',
  ],
  spawn: { x: 1, y: 4 },
  beacon: { x: 1, y: 2 },
  exit: { x: 11, y: 4 },
  gates: { A: { x: 5, y: 4 }, B: { x: 9, y: 4 } },
  plates: { A: { x: 2, y: 2 }, B: { x: 2, y: 6 } },
};
