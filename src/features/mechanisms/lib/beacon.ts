import type { Actor, Outcome, World } from '../../../shared/document';
import { withinReach } from '../../../shared/grid';

export function interactWithBeacon(world: World, actor: Actor): { world: World; outcome: Outcome } {
  const beacon = world.beacon;
  if ('position' in beacon) {
    if (!withinReach(actor.position, beacon.position)) return { world, outcome: { kind: 'miss' } };
    return { world: { ...world, beacon: { holder: actor.id } }, outcome: { kind: 'pick' } };
  }
  if (beacon.holder === actor.id) {
    return { world: { ...world, beacon: { position: actor.position } }, outcome: { kind: 'drop' } };
  }
  const giver = world.actors.find(other => other.id === beacon.holder);
  if (!giver || giver.id > actor.id || !withinReach(actor.position, giver.position)) {
    return { world, outcome: { kind: 'miss' } };
  }
  return {
    world: {
      ...world,
      beacon: { holder: actor.id },
      handoffs: [...world.handoffs, { from: giver.id, to: actor.id, tick: world.tick }],
    },
    outcome: { kind: 'take', from: giver.id },
  };
}
