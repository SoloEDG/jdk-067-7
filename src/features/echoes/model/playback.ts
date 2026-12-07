import type { Tape } from '../../../shared/document';

export function recordedAction(tape: Tape, index: number) {
  return tape.frames[index]?.action ?? 'wait';
}

export function tapeName(id: number) {
  return '分身 ' + id;
}
