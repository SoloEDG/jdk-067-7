import type { Gate, World } from '../../../shared/document';

export function gateTelemetry(world: World) {
  return (['A', 'B'] as const).map((id: Gate) => ({
    id,
    open: world.gates[id],
    label: world.gates[id] ? '已开启' : '已关闭',
  }));
}

export function beaconTelemetry(world: World, active: number) {
  if ('position' in world.beacon) return '位于地面';
  return world.beacon.holder === active ? '当前角色持有' : `分身 ${world.beacon.holder} 持有`;
}
