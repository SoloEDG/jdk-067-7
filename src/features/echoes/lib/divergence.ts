import type { Frame, Outcome, Tape } from '../../../shared/document';
import { samePoint } from '../../../shared/grid';

export type Divergence = Readonly<{ actor: number; tick: number; expected: Frame; actual: Frame }>;

export function firstDivergence(
  tape: Tape, tick: number, actual: Frame,
): Divergence | undefined {
  const expected = tape.frames[tick - 1];
  if (!expected) return;
  if (!samePoint(expected.position, actual.position) ||
      outcomeKey(expected.outcome) !== outcomeKey(actual.outcome)) {
    return { actor: tape.id, tick, expected, actual };
  }
}

function outcomeKey(outcome: Outcome) {
  if (outcome.kind === 'take') return outcome.kind + ':' + outcome.from;
  if (outcome.kind === 'gate') return outcome.kind + ':' + outcome.gate;
  return outcome.kind;
}
