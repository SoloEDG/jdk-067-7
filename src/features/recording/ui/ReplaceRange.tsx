import { useState } from 'react';
import { roundTicks, seconds } from '../../../shared/clock';
import { boundInterval } from '../lib/selection';
import type { Interval } from '../model/tracks';

export function ReplaceRange({ tick, onReplace }: { tick: number; onReplace: (interval: Interval) => void }) {
  const [interval, setInterval] = useState(() => boundInterval({ start: tick, end: tick + 8 }));
  return <form className="replace-range" onSubmit={event => {
    event.preventDefault();
    onReplace(boundInterval(interval));
  }}>
    <label>开始步 <input type="number" min={0} max={roundTicks - 1} value={interval.start}
      onChange={event => setInterval(boundInterval({ start: Number(event.target.value), end: interval.end }))} /></label>
    <label>结束步 <input type="number" min={interval.start + 1} max={roundTicks} value={interval.end}
      onChange={event => setInterval(boundInterval({ start: interval.start, end: Number(event.target.value) }))} /></label>
    <span>{seconds(interval.start)}–{seconds(interval.end)} 秒</span>
    <button type="submit" className="secondary">重录该段</button>
  </form>;
}
