import type { CSSProperties } from 'react';
import type { Gate, Level, Point, Tube, World } from '../../../shared/document';
import { samePoint } from '../../../shared/grid';
import { Cells } from './Cells';

const styles = (point: Point) => ({
  '--x': point.x + 1,
  '--y': point.y + 1,
} as CSSProperties);

export function Board({ level, world, active, interactive, route, onTile }: {
  level: Level;
  world: World;
  active: number;
  interactive: boolean;
  route: readonly Point[];
  onTile: (point: Point) => void;
}) {
  return <div className="board" style={{ '--cols': level.map[0].length, '--rows': level.map.length } as CSSProperties}
    aria-label="双门中继站地图">
    <Cells level={level} interactive={interactive} onTile={onTile} />
    {(['A', 'B'] as const).map(id => <PlateAndGate key={id} world={world} level={level} id={id} />)}
    <TubeMarkers tube={level.tube} />
    <span className="marker spawn" style={styles(level.spawn)} aria-hidden="true"><i /></span>
    <span className="marker exit" style={styles(level.exit)} aria-hidden="true"><i>↗</i></span>
    {route.map(point => <i className="marker route" key={point.x + ':' + point.y} style={styles(point)} />)}
    {'position' in world.beacon && <i className="marker beacon" style={styles(world.beacon.position)} aria-label="地面信标"><i /></i>}
    {world.actors.map(actor => {
      const overlap = world.actors.filter(other => samePoint(other.position, actor.position));
      const offset = (overlap.indexOf(actor) - (overlap.length - 1) / 2) * 23;
      const carrying = 'holder' in world.beacon && world.beacon.holder === actor.id;
      return <span key={actor.id} className={'marker actor ' + (actor.id === active ? 'present' : 'ghost') + ' actor-' + actor.id}
        style={{ ...styles(actor.position), '--offset': offset + '%' } as CSSProperties}
        aria-label={`第 ${actor.id} 轮位于 ${actor.position.x},${actor.position.y}${carrying ? '，手持信标' : ''}`}
        data-testid={'actor-' + actor.id} data-x={actor.position.x} data-y={actor.position.y} data-carrying={carrying}>
        <i>{actor.id}{carrying && <b />}</i>
      </span>;
    })}
  </div>;
}

function PlateAndGate({ world, level, id }: { world: World; level: Level; id: Gate }) {
  return <>
    <span className={`marker plate circuit-${id} ${world.gates[id] ? 'powered' : ''}`} style={styles(level.plates[id])} aria-hidden="true"><i>{id}</i></span>
    <span className={`marker gate circuit-${id} ${world.gates[id] ? 'powered' : ''}`} style={styles(level.gates[id])} aria-hidden="true"><i /></span>
  </>;
}

function TubeMarkers({ tube }: { tube: Tube }) {
  const mx = tube.mouth.x + 0.5;
  const my = tube.mouth.y + 0.5;
  const ex = tube.entrance.x + 0.5;
  const ey = tube.entrance.y + 0.5;
  return <>
    <svg className="tube-link" viewBox={`0 0 13 9`} preserveAspectRatio="none" aria-hidden="true">
      {/* 管内回送方向：入口 E（寄出拍 s）→ 接收口 M（接收拍 s-span） */}
      <path d={`M ${ex} ${ey} C ${ex} ${ey - 1.3}, ${mx} ${my - 1.3}, ${mx} ${my}`}
        className="tube-link-path" fill="none" />
      <path d={`M ${mx - 0.22} ${my - 0.42} L ${mx} ${my} L ${mx + 0.22} ${my - 0.42}`}
        className="tube-link-arrow" fill="none" />
    </svg>
    <span className="marker tube-mouth" style={styles(tube.mouth)} aria-hidden="true"><i>受</i></span>
    <span className="marker tube-entrance" style={styles(tube.entrance)} aria-hidden="true"><i>入</i></span>
    <span className="marker tube-tag" style={styles({ x: (tube.mouth.x + tube.entrance.x) / 2, y: tube.mouth.y - 1 })} aria-hidden="true">
      <i>回送 −{tube.span} 拍</i>
    </span>
  </>;
}
