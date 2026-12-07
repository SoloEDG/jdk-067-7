export type Point = Readonly<{ x: number; y: number }>;
export type Direction = 'up' | 'down' | 'left' | 'right';
export type Gate = 'A' | 'B';
export type Action = 'wait' | 'interact' | Direction;
export type Actor = Readonly<{ id: number; position: Point }>;
export type Beacon = { holder: number } | { position: Point };
export type Handoff = Readonly<{ from: number; to: number; tick: number }>;
export type Level = Readonly<{
  name: string;
  map: readonly string[];
  spawn: Point;
  beacon: Point;
  exit: Point;
  gates: Record<Gate, Point>;
  plates: Record<Gate, Point>;
}>;

export type Outcome =
  | { kind: 'wait' | 'move' | 'wall' | 'pick' | 'drop' | 'miss' }
  | { kind: 'gate'; gate: Gate }
  | { kind: 'take'; from: number };

export type Frame = Readonly<{
  action: Action;
  position: Point;
  outcome: Outcome;
}>;

export type Tape = Readonly<{ id: number; frames: readonly Frame[] }>;
export type World = Readonly<{
  tick: number;
  actors: readonly Actor[];
  beacon: Beacon;
  gates: Record<Gate, boolean>;
  handoffs: readonly Handoff[];
  won: boolean;
}>;
