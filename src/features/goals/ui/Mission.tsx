import type { World } from '../../../shared/document';
import { hintForRound, relayProgress } from '../model/objectives';

export function Mission({ world, active }: { world: World; active: number }) {
  return <section className="mission" aria-labelledby="mission-title">
    <h2 id="mission-title">撤离目标</h2>
    <p>{hintForRound(active)}</p>
    <div className="objective-progress">
      <span>完成两次交接</span><strong data-testid="handoff-count">{relayProgress(world)} / 2</strong>
    </div>
    <div className="objective-progress">
      <span>携带信标抵达出口</span>
      <strong data-testid="result" className={world.won ? 'powered' : ''}>{world.won ? '通关成功' : '待完成'}</strong>
    </div>
  </section>;
}
