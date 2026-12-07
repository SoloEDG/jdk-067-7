import type { CSSProperties } from 'react';
import type { Gate, Level, Point, World } from '../../../shared/document';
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
