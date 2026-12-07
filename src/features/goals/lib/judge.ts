import type { Level, World } from '../../../shared/document';
import { roundLimit } from '../../../shared/clock';
import { samePoint } from '../../../shared/grid';
import { relayProgress } from '../model/objectives';

export function reachedExit(level: Level, world: World, active: number) {
  const player = world.actors.find(actor => actor.id === active);
  return active === roundLimit && player !== undefined &&
    samePoint(player.position, level.exit) && 'holder' in world.beacon &&
    world.beacon.holder === active && relayProgress(world) === roundLimit - 1;
}
