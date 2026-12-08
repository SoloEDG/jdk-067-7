import type { Level, Point } from '../../../shared/document';
import { samePoint } from '../../../shared/grid';

export function Cells({ level, interactive, onTile }: {
  level: Level;
  interactive: boolean;
  onTile: (position: Point) => void;
}) {
  const landmarks = [
    ['起点', level.spawn],
    ['信标与时间管接收口', level.beacon],
    ['时间管入口', level.tube.entrance],
    ['踏板 A', level.plates.A],
    ['踏板 B', level.plates.B],
    ['闸门 A', level.gates.A],
    ['闸门 B', level.gates.B],
    ['出口', level.exit],
  ] as const;
  return level.map.flatMap((row, y) => [...row].map((tile, x) => {
    const point = { x, y };
    const id = x + ':' + y;
    const label = landmarks.find(([, position]) => samePoint(position, point))?.[0];
    if (tile === '#') return <span className="cell wall" key={id} aria-hidden="true" />;
    return <button type="button" key={id} className={'cell floor' + (x > 9 ? ' chamber-east' : x > 5 ? ' chamber-central' : '') + (y === 4 ? ' corridor' : '')}
      disabled={!interactive}
      tabIndex={label ? undefined : -1} aria-label={label ? `前往${label}` : `前往 ${x},${y}`}
      data-tile={id} onClick={() => onTile(point)} />;
  }));
}
