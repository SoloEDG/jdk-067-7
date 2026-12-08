import type { Tube, World } from '../../../shared/document';
import { beaconTelemetry, gateTelemetry, tubeTelemetry } from '../model/telemetry';

function coordinate(point: { x: number; y: number }) {
  return `(${point.x},${point.y})`;
}

export function RelayStatus({ world, active, tube }: { world: World; active: number; tube?: Tube }) {
  const tubeInfo = tube ? tubeTelemetry(world, tube) : null;
  return <section className="relay-status" aria-labelledby="relay-title">
    <h2 id="relay-title">机关状态</h2>
    {gateTelemetry(world).map(gate => <div key={gate.id} className="mechanism-row">
      <span className={`circuit-badge circuit-${gate.id}`}>{gate.id}</span>
      <span>闸门 {gate.id}</span>
      <strong data-testid={`gate-${gate.id}`} className={gate.open ? 'powered' : ''}>{gate.label}</strong>
    </div>)}
    <div className="mechanism-row">
      <span className="circuit-badge beacon-badge">◆</span><span>信标</span>
      <strong data-testid="beacon-status">{beaconTelemetry(world, active)}</strong>
    </div>
    {tubeInfo && <div className="mechanism-row tube-row" data-testid="tube-status">
      <span className="circuit-badge tube-badge">管</span>
      <span>时间管 · 回送 {tubeInfo.span} 拍</span>
      <strong>
        {tubeInfo.lastSendTick === null
          ? `入口${coordinate(tubeInfo.entrance)} 待寄`
          : `第 ${tubeInfo.lastSendTick} 拍 · 分身${tubeInfo.lastSender}寄出`}
      </strong>
    </div>}
    {tubeInfo && <p className="tube-coords">入口 {coordinate(tubeInfo.entrance)} → 接收口 {coordinate(tubeInfo.mouth)}（接收拍 = 寄送拍 − {tubeInfo.span}）</p>}
  </section>;
}
