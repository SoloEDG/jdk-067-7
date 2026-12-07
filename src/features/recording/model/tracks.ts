import type { Action, Frame, Tape } from '../../../shared/document';

export type Interval = Readonly<{ start: number; end: number }>;

export function makeTape(id: number, frames: readonly Frame[]): Tape {
  return { id, frames };
}

export function replaceInterval(tape: Tape, interval: Interval, actions: readonly Frame[]): Action[] {
  return [
    ...tape.frames.slice(0, interval.start),
    ...actions,
    ...tape.frames.slice(interval.end),
  ].map(frame => frame.action);
}
