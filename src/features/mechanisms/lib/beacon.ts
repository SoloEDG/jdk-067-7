import type { Actor, Outcome, Tube, World } from '../../../shared/document';
import { samePoint, withinReach } from '../../../shared/grid';

export function interactWithBeacon(
  world: World,
  actor: Actor,
  tube?: Tube,
): { world: World; outcome: Outcome } {
  const beacon = world.beacon;

  // 时间管寄送：必须实际持有同一枚信标，并且本人站在入口格。
  // 寄送后信标进入管内回送状态； retroactive 的接收由 tube 一致性引擎闭环。
  if (
    tube &&
    samePoint(actor.position, tube.entrance) &&
    'holder' in beacon &&
    beacon.holder === actor.id
  ) {
    return {
      world: {
        ...world,
        beacon: { tube: { sendTick: world.tick, actor: actor.id } },
        tubeSends: [
          ...world.tubeSends,
          { tick: world.tick, actor: actor.id, entrance: tube.entrance },
        ],
      },
      outcome: { kind: 'tube-send' },
    };
  }

  if ('position' in beacon) {
    if (!withinReach(actor.position, beacon.position)) return { world, outcome: { kind: 'miss' } };
    return { world: { ...world, beacon: { holder: actor.id } }, outcome: { kind: 'pick' } };
  }
  if ('holder' in beacon) {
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
  // 信标正在时间管中回送，普通互动无法接触。
  return { world, outcome: { kind: 'miss' } };
}
