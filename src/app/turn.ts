import type { Action, Actor, Frame, Tape, World } from '../shared/document';
import { addDirection } from '../shared/grid';
import { recordedAction, firstDivergence, type Divergence } from '../features/echoes';
import { reachedExit } from '../features/goals';
import { gatePower, interactWithBeacon } from '../features/mechanisms';
import { obstruction, station } from '../features/scene';

export type Turn = Readonly<{
  world: World;
  recorded: readonly Frame[];
  divergences: readonly Divergence[];
}>;

export function initialTurn(active: number): Turn {
  const actors = Array.from({ length: active }, (_, index) => ({ id: index + 1, position: station.spawn }));
  return {
    world: {
      tick: 0, actors, beacon: { position: station.beacon },
      gates: { A: false, B: false }, handoffs: [], tubeSends: [], won: false,
    },
    recorded: [],
    divergences: [],
  };
}

export function advanceTurn(previous: Turn, past: readonly Tape[], action: Action, reference?: Tape): Turn {
  let world = { ...previous.world, tick: previous.world.tick + 1 };
  const divergences = [...previous.divergences];
  let recorded = previous.recorded;
  for (const actor of world.actors) {
    const tape = past[actor.id - 1];
    const { after, frame } = act(world, actor, tape ? recordedAction(tape, world.tick - 1) : action);
    world = after;
    if (!tape) recorded = [...recorded, frame];
    const baseline = tape ?? reference;
    if (baseline && !divergences.some(entry => entry.actor === actor.id)) {
      const difference = firstDivergence(baseline, world.tick, frame);
      if (difference) divergences.push(difference);
    }
  }
  const live = world.actors.length;
  world = { ...world, won: world.won || reachedExit(station, world, live) };
  return { world, recorded, divergences };
}

export function runActions(past: readonly Tape[], actions: readonly Action[], reference?: Tape): Turn[] {
  const turns = [initialTurn(past.length + 1)];
  for (const action of actions) {
    turns.push(advanceTurn(turns[turns.length - 1], past, action, reference));
  }
  return turns;
}

function act(world: World, actor: Actor, action: Action): { after: World; frame: Frame } {
  if (action === 'wait') return { after: world, frame: { action, position: actor.position, outcome: { kind: 'wait' } } };
  if (action === 'interact') {
    const result = interactWithBeacon(world, actor, station.tube);
    return { after: result.world, frame: { action, position: actor.position, outcome: result.outcome } };
  }
  const target = addDirection(actor.position, action);
  const blocked = obstruction(station, world.gates, target);
  if (blocked) return { after: world, frame: { action, position: actor.position, outcome: blocked } };
  const actors = world.actors.map(other => other.id === actor.id ? { ...other, position: target } : other);
  return {
    after: { ...world, actors, gates: gatePower(station, actors) },
    frame: { action, position: target, outcome: { kind: 'move' } },
  };
}
