import type { Gate, Tube, World } from '../../../shared/document';

export function gateTelemetry(world: World) {
  return (['A', 'B'] as const).map((id: Gate) => ({
    id,
    open: world.gates[id],
    label: world.gates[id] ? '已开启' : '已关闭',
  }));
}

export function beaconTelemetry(world: World, active: number) {
  if ('position' in world.beacon) return '位于地面';
  if ('tube' in world.beacon) {
    return `已入时间管（第 ${world.beacon.tube.sendTick} 拍寄出）`;
  }
  return world.beacon.holder === active ? '当前角色持有' : `分身 ${world.beacon.holder} 持有`;
}

export function tubeTelemetry(world: World, tube: Tube) {
  const sends = world.tubeSends;
  const last = sends.at(-1);
  return {
    id: tube.id,
    name: tube.name,
    span: tube.span,
    entrance: tube.entrance,
    mouth: tube.mouth,
    sendCount: sends.length,
    lastSendTick: last?.tick ?? null,
    lastSender: last?.actor ?? null,
  };
}
