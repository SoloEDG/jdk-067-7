import { seconds } from '../../../shared/clock';
import type { Outcome } from '../../../shared/document';
import type { Divergence } from '../lib/divergence';

function describe(outcome: Outcome) {
  switch (outcome.kind) {
    case 'take': return '从分身 ' + outcome.from + ' 接到信标';
    case 'gate': return '被闸门 ' + outcome.gate + ' 挡住';
    case 'wall': return '碰到墙壁';
    case 'miss': return '没有接到信标';
    case 'pick': return '拾取地面信标';
    case 'drop': return '放下信标';
    case 'tube-send': return '通过三步时间管寄出信标';
    case 'move': return '前进一格';
    case 'wait': return '原地等待';
  }
}

export function DivergencePanel({ divergences, canSeek, onSeek }: {
  divergences: readonly Divergence[];
  canSeek: boolean;
  onSeek: (tick: number) => void;
}) {
  return <section className="divergence-panel" aria-labelledby="divergence-title">
    <h2 id="divergence-title">回放偏差</h2>
    {!divergences.length ? <p className="clear-divergence">暂无偏差</p> :
      divergences.map(diff => {
        const details = `分身 ${diff.actor} · ${seconds(diff.tick)} 秒`;
        return <div className="divergence" key={diff.actor} data-testid={`deviation-${diff.actor}`}>
          {canSeek ? <button type="button" onClick={() => onSeek(diff.tick)}>{details} ↗</button> : <strong>{details}</strong>}
          <p>原录制{describe(diff.expected.outcome)}，回放{describe(diff.actual.outcome)}。</p>
          <small>位置 {diff.expected.position.x},{diff.expected.position.y} → {diff.actual.position.x},{diff.actual.position.y}</small>
        </div>;
      })}
  </section>;
}
