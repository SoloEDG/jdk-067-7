import type { CSSProperties } from 'react';
import { roundTicks, seconds } from '../../../shared/clock';
import type { Frame, Tape } from '../../../shared/document';
import { ReplaceRange } from './ReplaceRange';
import type { Interval } from '../model/tracks';

export function Timeline({ tapes, live, active, selected, tick, running, onSelect, onSeek, onReplace }: {
  tapes: readonly Tape[];
  live: readonly Frame[] | null;
  active: number;
  selected: number | null;
  tick: number;
  running: boolean;
  onSelect: (id: number) => void;
  onSeek: (tick: number) => void;
  onReplace: (id: number, range: Interval) => void;
}) {
  return <section className="timeline" aria-labelledby="recording-title">
    <header className="timeline-header">
      <div><h2 id="recording-title">动作录制</h2><p>每一步 0.25 秒</p></div>
      <div className="timeline-legend"><span><i />移动</span><span><i />信标互动</span></div>
    </header>
    <div className="axis" aria-hidden="true">
      <span>0 秒</span><span>3 秒</span><span>6 秒</span><span>9 秒</span><span>12 秒</span><span>15 秒</span>
    </div>
    {[1, 2, 3].map(id => {
      const tape = tapes.find(item => item.id === id);
      const frames = active === id && live ? live : tape?.frames;
      return <div className={'track actor-' + id + (selected === id ? ' selected' : '')} key={id}>
        <button type="button" className="track-label" disabled={!tape || running}
          aria-pressed={selected === id} onClick={() => onSelect(id)}>
          <i>{id}</i><span>{tape ? '分身 ' + id : active === id ? '当前轮' : '待录制'}</span>
        </button>
        <div className="track-strip" aria-hidden="true">
          {Array.from({ length: roundTicks }, (_, index) => {
            const frame = frames?.[index];
            const type = frame?.action === 'interact' ? ' interaction' : frame?.action === 'wait' ? ' wait' : '';
            return <i key={index} className={'track-tick' + (frame ? ' recorded' : '') + type} />;
          })}
          {(selected === id || (selected === null && active === id)) && <span className="playhead"
            style={{ '--progress': tick / roundTicks * 100 + '%' } as CSSProperties} />}
        </div>
      </div>;
    })}
    {selected !== null && !running && <div className="review-tools">
      <label className="seek">回放位置 <input type="range" min={0} max={roundTicks} value={tick}
        onChange={event => onSeek(Number(event.target.value))} /><output>{seconds(tick)} 秒</output></label>
      <ReplaceRange key={selected} tick={tick} onReplace={range => onReplace(selected, range)} />
    </div>}
  </section>;
}
