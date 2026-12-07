import { roundLimit, roundTicks, seconds } from '../shared/clock';
import type { World } from '../shared/document';
import type { ComponentProps } from 'react';
import type { Interval } from '../features/recording';

export function Controls({ active, world, total, recording, paused, interval, onStart, onPause, onWait,
  onInteract, onCancel }: {
  active: number;
  world: World;
  total: number;
  recording: boolean;
  paused: boolean;
  interval?: Interval;
  onStart: ComponentProps<'button'>['onClick'];
  onPause: ComponentProps<'button'>['onClick'];
  onWait: ComponentProps<'button'>['onClick'];
  onInteract: ComponentProps<'button'>['onClick'];
  onCancel: ComponentProps<'button'>['onClick'];
}) {
  const limit = interval?.end ?? roundTicks;
  const remaining = Math.max(0, limit - world.tick);
  return <div className="controls">
    <div className="clock" aria-label={interval ? '重录剩余时间' : '本轮剩余时间'}>
      <span>{interval ? '选段剩余' : '剩余时间'}</span>
      <div className="time-readout" data-testid="clock">{seconds(remaining)}<small> S</small></div>
    </div>
    <div className="control-actions">
      {recording ? <>
        <button type="button" className="primary" disabled={paused} onClick={onInteract}>信标互动 <kbd>E</kbd></button>
        <button type="button" className="secondary" onClick={onPause}>{paused ? '继续' : '暂停'}</button>
        <button type="button" className="secondary" onClick={onWait}>{interval ? '原地等待至选段结束' : '原地等待至本轮结束'}</button>
        {interval && <button type="button" onClick={onCancel}>取消重录</button>}
      </> : total < roundLimit &&
        <button className="primary start" type="button" onClick={onStart}>开始第 {total + 1} 轮 <span aria-hidden="true">→</span></button>}
      {!recording && total === roundLimit && <p className={world.won ? 'end-state powered' : 'end-state'}>
        {world.won ? '撤离完成' : active === roundLimit ? '可在录制区重试任意选段' : '正在查看已存录制'}
      </p>}
    </div>
  </div>;
}
