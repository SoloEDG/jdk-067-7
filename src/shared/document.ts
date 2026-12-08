export type Point = Readonly<{ x: number; y: number }>;
export type Direction = 'up' | 'down' | 'left' | 'right';
export type Gate = 'A' | 'B';
export type Action = 'wait' | 'interact' | Direction;
export type Actor = Readonly<{ id: number; position: Point }>;
/**
 * 同一枚信标在一条已决回放里的唯一归属：
 * - position：停在某格（含时间管接收口显现）
 * - holder：由某一轮角色实际持有
 * - tube：已从入口寄出、正在时间管中回送（对应未来拍的寄送动作）
 */
export type Beacon = { holder: number } | { position: Point } | { tube: TubeTransit };
export type TubeTransit = Readonly<{ sendTick: number; actor: number }>;
export type TubeSendRecord = Readonly<{ tick: number; actor: number; entrance: Point }>;
/**
 * 三步时间管：在 entrance（入口）寄出信标，
 * 信标在 sendTick - span 拍于 mouth（接收口）显现，即向过去回送 span 拍。
 */
export type Tube = Readonly<{
  id: string;
  name: string;
  entrance: Point;
  mouth: Point;
  span: number;
}>;
export type Handoff = Readonly<{ from: number; to: number; tick: number }>;
export type Level = Readonly<{
  name: string;
  map: readonly string[];
  spawn: Point;
  beacon: Point;
  exit: Point;
  gates: Record<Gate, Point>;
  plates: Record<Gate, Point>;
  tube: Tube;
}>;

export type Outcome =
  | { kind: 'wait' | 'move' | 'wall' | 'pick' | 'drop' | 'miss' }
  | { kind: 'gate'; gate: Gate }
  | { kind: 'take'; from: number }
  | { kind: 'tube-send' };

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
  tubeSends: readonly TubeSendRecord[];
  won: boolean;
}>;
