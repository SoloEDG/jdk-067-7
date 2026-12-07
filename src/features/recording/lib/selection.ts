import { roundTicks } from '../../../shared/clock';
import type { Interval } from '../model/tracks';

export function boundInterval(interval: Interval): Interval {
  const start = Math.max(0, Math.min(roundTicks - 1, Math.trunc(interval.start || 0)));
  const end = Math.max(start + 1, Math.min(roundTicks, Math.trunc(interval.end || start + 1)));
  return { start, end };
}
