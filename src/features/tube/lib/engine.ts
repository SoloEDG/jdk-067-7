/**
 * 三步时间管 · 单信标一致性求解引擎
 *
 * 规则（与任务约定一一对应）：
 * 1. 一条演出里始终只有同一枚信标；每个自洽候选最多一次真实寄送。
 * 2. 时间管把信标从入口 entrance 送回 span 拍之前的接收口 mouth：
 *    接收拍 r = 寄送拍 s - span。r 拍的接收必须由 s 拍的真实寄送动作支撑。
 * 3. 寄送瞬间，寄件人必须实际持有信标且站在入口格（同一拍的信标只有一个归属）。
 * 4. 求解分两层：
 *    - trial 临时直放：不施加回溯到达，只按输入动作顺序模拟。其信标状态
 *      仅用于定位矛盾，永远不会作为“已决回放”交给关卡判定。
 *    - closure 闭环回放：为每个入口寄送尝试施加 r 拍的接收约束，再逐拍传播，
 *      只有“寄送在闭环传播后依然真实发生”的候选才算自洽。
 * 5. 同一输入若枚举到两个互不相同的自洽候选，返回 ambiguous 与逐拍对照；
 *    由调用方选定一套后，才允许对该完整回放做关卡判定。
 *
 * 本模块只依赖类型，不做任何运行时导入，便于用 Node 类型擦除直接跑校验脚本。
 */
import type { Action, Gate, Level, Point, Tape } from '../../../shared/document';

export const TUBE_SPAN = 3;

// ---------------------------------------------------------------- 几何工具

const VECTORS: Record<Exclude<Action, 'wait' | 'interact'>, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

function manhattan(a: Point, b: Point): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function withinReach(a: Point, b: Point): boolean {
  return manhattan(a, b) <= 1;
}

function moveTarget(from: Point, direction: Exclude<Action, 'wait' | 'interact'>): Point {
  const v = VECTORS[direction];
  return { x: from.x + v.x, y: from.y + v.y };
}

// ---------------------------------------------------------------- 输入/台账类型

export type TrackInput = Readonly<{ actor: number; actions: readonly Action[] }>;

export type TubePerformanceInput = Readonly<{
  id: string;
  title: string;
  level: Level;
  tracks: readonly TrackInput[];
}>;

/** 信标在某一拍的唯一归属：地面某格 / 某角色持有 / 已进入时间管 */
export type LedgerBeacon =
  | { kind: 'ground'; at: Point }
  | { kind: 'held'; actor: number }
  | { kind: 'sent'; sendTick: number; actor: number };

export type TubeLedgerEvent =
  | { kind: 'tube-arrive'; tick: number; at: Point; sendTick: number; actor: number }
  | { kind: 'tube-send'; tick: number; actor: number; at: Point }
  | { kind: 'pick'; tick: number; actor: number; at: Point }
  | { kind: 'drop'; tick: number; actor: number; at: Point }
  | { kind: 'take'; tick: number; from: number; to: number; at: Point }
  | { kind: 'miss'; tick: number; actor: number; reason: string };

export type ActorBeat = Readonly<{
  actor: number;
  action: Action;
  from: Point;
  to: Point;
  blocked?: 'wall' | `gate:${Gate}`;
}>;

export type BeatKey =
  | 'initial'
  | 'send'
  | 'receive'
  | 'early-receipt'
  | 'contradiction'
  | 'choice'
  | 'handoff';

export type BeatLedger = Readonly<{
  tick: number;
  actors: readonly ActorBeat[];
  beacon: LedgerBeacon;
  events: readonly TubeLedgerEvent[];
  arrival?: Readonly<{ sendTick: number; at: Point }>;
  key?: BeatKey;
}>;

export type Candidate = Readonly<{
  id: string;
  label: string;
  commitSend: Readonly<{ tick: number; actor: number }> | null;
  receiptActor: number | null;
  beats: readonly BeatLedger[];
  sends: readonly Extract<TubeLedgerEvent, { kind: 'tube-send' }>[];
  arrivals: readonly Extract<TubeLedgerEvent, { kind: 'tube-arrive' }>[];
  violations: readonly string[];
  signature: string;
}>;

export type BeaconSummary = Readonly<{
  text: string;
  holder: number | null;
  at: Point | null;
  sentTick: number | null;
}>;

export type BeatDiff = Readonly<{
  tick: number;
  same: boolean;
  a: BeaconSummary;
  b: BeaconSummary;
  eventsA: readonly string[];
  eventsB: readonly string[];
}>;

export type ChainNode = Readonly<{ tick: number; kind: string; text: string }>;

export type ContradictionReport = Readonly<{
  /** 矛盾爆发拍：闭环传播后，原持有者在入口的寄送无法成立的那一拍 */
  beat: number;
  /** 起因拍：提早接收（取走管回信标）发生的那一拍 */
  rootCauseBeat: number;
  sendTick: number;
  receiveTick: number;
  sender: number;
  earlyReceiver: number | null;
  reason: string;
  chain: readonly ChainNode[];
  /** 临时试算回放（明确标记为试算，禁止进入关卡判定） */
  trialBeats: readonly BeatLedger[];
  /** 施加接收约束后的闭环传播回放 */
  closureBeats: readonly BeatLedger[];
}>;

export type TubeVerdict =
  | { status: 'consistent'; inputId: string; candidate: Candidate; trialBeats: readonly BeatLedger[] }
  | { status: 'ambiguous'; inputId: string; candidates: readonly Candidate[]; comparison: readonly BeatDiff[]; firstDivergenceTick: number; trialBeats: readonly BeatLedger[] }
  | { status: 'contradiction'; inputId: string; contradiction: ContradictionReport }
  | { status: 'idle'; inputId: string; reasons: readonly string[] }
  | { status: 'invalid'; inputId: string; reasons: readonly string[] };

export type CommittedJudgment = Readonly<{
  ok: boolean;
  checks: readonly { id: string; label: string; pass: boolean; detail: string }[];
  summary: string;
}>;

export type SelectedRecording = Readonly<{
  candidate: Candidate;
  judgment: CommittedJudgment;
}>;

// ---------------------------------------------------------------- 位置确定性回放

function gateClosed(level: Level, gates: Record<Gate, boolean>, target: Point): 'wall' | `gate:${Gate}` | undefined {
  if (level.map[target.y]?.[target.x] !== '.') return 'wall';
  for (const gate of ['A', 'B'] as const) {
    if (samePoint(level.gates[gate], target) && !gates[gate]) return `gate:${gate}`;
  }
  return undefined;
}

/** 与 src/app/turn.ts 的移动/闸门规则保持一致：逐角色、逐拍顺序推进，移动后重算踏板供电。 */
function simulatePositions(
  level: Level,
  tracks: readonly TrackInput[],
  ids: readonly number[],
  length: number,
): ActorBeat[][] {
  const positions = new Map<number, Point>(ids.map(id => [id, { ...level.spawn }]));
  const gates: Record<Gate, boolean> = { A: false, B: false };
  const grid: ActorBeat[][] = [];
  for (let tick = 1; tick <= length; tick++) {
    const row: ActorBeat[] = [];
    for (const id of ids) {
      const track = tracks.find(item => item.actor === id)!;
      const action: Action = track.actions[tick - 1] ?? 'wait';
      const from = positions.get(id)!;
      if (action === 'wait' || action === 'interact') {
        row.push({ actor: id, action, from: { ...from }, to: { ...from } });
        continue;
      }
      const target = moveTarget(from, action);
      const blocked = gateClosed(level, gates, target);
      if (blocked) {
        row.push({ actor: id, action, from: { ...from }, to: { ...from }, blocked });
        continue;
      }
      positions.set(id, target);
      for (const gate of ['A', 'B'] as const) {
        gates[gate] = ids.some(actorId => samePoint(positions.get(actorId)!, level.plates[gate]));
      }
      row.push({ actor: id, action, from: { ...from }, to: { ...target } });
    }
    grid.push(row);
  }
  return grid;
}

// ---------------------------------------------------------------- 信标闭环回放

type ArrivalConstraint = Readonly<{ tick: number; at: Point; sendTick: number; actor: number }>;

type ReplayResult = Readonly<{
  beats: BeatLedger[];
  sends: Extract<TubeLedgerEvent, { kind: 'tube-send' }>[];
  arrivals: Extract<TubeLedgerEvent, { kind: 'tube-arrive' }>[];
}>;

function actorPositionAt(row: readonly ActorBeat[], actor: number): Point {
  return row.find(beat => beat.actor === actor)?.to ?? { x: -1, y: -1 };
}

function runReplay(
  input: TubePerformanceInput,
  posGrid: readonly ActorBeat[][],
  opts: { arrival?: ArrivalConstraint; receiverChoice?: number | null } = {},
): ReplayResult {
  const { level } = input;
  const tube = level.tube;
  const ids = [...new Set(input.tracks.map(track => track.actor))].sort((a, b) => a - b);
  const length = Math.max(1, ...input.tracks.map(track => track.actions.length));

  const beats: BeatLedger[] = [{
    tick: 0,
    actors: ids.map(id => ({ actor: id, action: 'wait' as Action, from: { ...level.spawn }, to: { ...level.spawn } })),
    beacon: { kind: 'ground', at: { ...level.beacon } },
    events: [],
    key: 'initial',
  }];
  const sends: ReplayResult['sends'] = [];
  const arrivals: ReplayResult['arrivals'] = [];

  for (let tick = 1; tick <= length; tick++) {
    const row = posGrid[tick - 1] ?? [];
    const events: TubeLedgerEvent[] = [];
    let beacon: LedgerBeacon = beats[tick - 1].beacon;
    let arrivalMeta: BeatLedger['arrival'];
    let key: BeatKey | undefined;

    if (opts.arrival && opts.arrival.tick === tick) {
      beacon = { kind: 'ground', at: { ...opts.arrival.at } };
      const event: TubeLedgerEvent = {
        kind: 'tube-arrive', tick, at: { ...opts.arrival.at },
        sendTick: opts.arrival.sendTick, actor: opts.arrival.actor,
      };
      events.push(event);
      arrivals.push(event);
      arrivalMeta = { sendTick: opts.arrival.sendTick, at: { ...opts.arrival.at } };
      key = 'receive';
    }

    // 接收拍上同时有多名角色在接收口旁互动时，枚举器指定唯一归属者；
    // 其余竞争互动在该候选中记为 miss（单一信标同一拍只能归一人）。
    const competingReceivers = opts.arrival && opts.arrival.tick === tick
      ? row.filter(beat => beat.action === 'interact' && withinReach(beat.to, opts.arrival!.at)).map(beat => beat.actor)
      : [];

    for (const beat of row) {
      if (beat.action !== 'interact') continue;
      const id = beat.actor;
      const pos = beat.to;

      // 1) 时间管寄送：必须持有本枚信标且站在入口。
      if (samePoint(pos, tube.entrance) && beacon.kind === 'held' && beacon.actor === id) {
        const event: TubeLedgerEvent = { kind: 'tube-send', tick, actor: id, at: { ...tube.entrance } };
        events.push(event);
        sends.push(event);
        beacon = { kind: 'sent', sendTick: tick, actor: id };
        key = 'send';
        continue;
      }

      // 2) 竞争接收的归属枚举。
      if (competingReceivers.length > 1 && opts.receiverChoice !== undefined && opts.receiverChoice !== null) {
        if (competingReceivers.includes(id)) {
          if (id === opts.receiverChoice) {
            beacon = { kind: 'held', actor: id };
            events.push({ kind: 'pick', tick, actor: id, at: { ...pos } });
            key = 'choice';
          } else {
            events.push({ kind: 'miss', tick, actor: id, reason: `同一接收拍信标已归分身 ${opts.receiverChoice}` });
          }
          continue;
        }
      }

      // 3) 普通信标互动（规则与 features/mechanisms/lib/beacon.ts 一致）。
      if (beacon.kind === 'ground') {
        if (withinReach(pos, beacon.at)) {
          const pickedAt = { ...beacon.at };
          beacon = { kind: 'held', actor: id };
          events.push({ kind: 'pick', tick, actor: id, at: pickedAt });
        } else {
          events.push({ kind: 'miss', tick, actor: id, reason: '不在信标旁（距离超过 1 格）' });
        }
        continue;
      }

      if (beacon.kind === 'held') {
        if (beacon.actor === id) {
          beacon = { kind: 'ground', at: { ...pos } };
          events.push({ kind: 'drop', tick, actor: id, at: { ...pos } });
          continue;
        }
        const giver = beacon.actor;
        const giverPos = actorPositionAt(row, giver);
        if (giver < id && withinReach(pos, giverPos)) {
          beacon = { kind: 'held', actor: id };
          events.push({ kind: 'take', tick, from: giver, to: id, at: { ...pos } });
          if (key !== 'receive') key = 'handoff';
        } else if (giver > id) {
          events.push({ kind: 'miss', tick, actor: id, reason: `交接方向只允许分身 ${giver} → 更大编号` });
        } else {
          events.push({ kind: 'miss', tick, actor: id, reason: `与分身 ${giver} 距离超过 1 格` });
        }
        continue;
      }

      events.push({ kind: 'miss', tick, actor: id, reason: '信标正在时间管中回送' });
    }

    beats.push({ tick, actors: row, beacon, events, arrival: arrivalMeta, key });
  }

  return { beats, sends, arrivals };
}

// ---------------------------------------------------------------- 汇总/对照

export function beaconSummary(beacon: LedgerBeacon): BeaconSummary {
  if (beacon.kind === 'ground') {
    return { text: `地面 (${beacon.at.x},${beacon.at.y})`, holder: null, at: { ...beacon.at }, sentTick: null };
  }
  if (beacon.kind === 'held') {
    return { text: `分身 ${beacon.actor} 持有`, holder: beacon.actor, at: null, sentTick: null };
  }
  return { text: `管内回送（第 ${beacon.sendTick} 拍寄出）`, holder: beacon.actor, at: null, sentTick: beacon.sendTick };
}

export function eventText(event: TubeLedgerEvent): string {
  switch (event.kind) {
    case 'tube-arrive':
      return `第${event.tick}拍 接收口显现（对应第${event.sendTick}拍分身${event.actor}寄送）`;
    case 'tube-send':
      return `第${event.tick}拍 分身${event.actor} 在入口寄出`;
    case 'pick':
      return `第${event.tick}拍 分身${event.actor} 拾取信标`;
    case 'drop':
      return `第${event.tick}拍 分身${event.actor} 放下信标`;
    case 'take':
      return `第${event.tick}拍 分身${event.to} 从分身${event.from} 接过信标`;
    case 'miss':
      return `第${event.tick}拍 分身${event.actor} 互动无效：${event.reason}`;
  }
}

function signatureOf(replay: ReplayResult, commit: Candidate['commitSend'], receipt: number | null): string {
  const ledger = replay.beats.map(row =>
    `${row.tick}:${row.beacon.kind}${row.beacon.kind === 'ground' ? `@${row.beacon.at.x},${row.beacon.at.y}` : ''}${row.beacon.kind === 'held' ? `#${row.beacon.actor}` : ''}${row.beacon.kind === 'sent' ? `@${row.beacon.sendTick}` : ''}`,
  ).join('|');
  const events = replay.beats.flatMap(row => row.events.map(event => eventText(event))).join(';');
  return `${commit ? `${commit.tick}/${commit.actor}` : 'none'}|${receipt ?? '-'}|${ledger}|${events}`;
}

export function compareCandidates(a: Candidate, b: Candidate): readonly BeatDiff[] {
  const last = Math.max(a.beats.length, b.beats.length);
  const diffs: BeatDiff[] = [];
  for (let i = 0; i < last; i++) {
    const ra = a.beats[i];
    const rb = b.beats[i];
    const sa = ra ? beaconSummary(ra.beacon) : { text: '—', holder: null, at: null, sentTick: null };
    const sb = rb ? beaconSummary(rb.beacon) : { text: '—', holder: null, at: null, sentTick: null };
    const ea = ra ? ra.events.map(eventText) : [];
    const eb = rb ? rb.events.map(eventText) : [];
    const same = sa.text === sb.text && ea.join(';') === eb.join(';');
    diffs.push({ tick: i, same, a: sa, b: sb, eventsA: ea, eventsB: eb });
  }
  return diffs;
}

// ---------------------------------------------------------------- 主求解

type Attempt = Readonly<{ tick: number; actor: number }>;

function entranceAttempts(posGrid: readonly ActorBeat[][], tube: Level['tube']): Attempt[] {
  const found: Attempt[] = [];
  posGrid.forEach((row, index) => {
    const tick = index + 1;
    for (const beat of row) {
      if (beat.action === 'interact' && samePoint(beat.to, tube.entrance)) {
        if (!found.some(item => item.tick === tick && item.actor === beat.actor)) {
          found.push({ tick, actor: beat.actor });
        }
      }
    }
  });
  return found.sort((x, y) => x.tick - y.tick || x.actor - y.actor);
}

function receiversAtTick(posGrid: readonly ActorBeat[][], tick: number, at: Point): number[] {
  const row = posGrid[tick - 1];
  if (!row) return [];
  return row.filter(beat => beat.action === 'interact' && withinReach(beat.to, at)).map(beat => beat.actor);
}

export function resolvePerformance(input: TubePerformanceInput): TubeVerdict {
  const tube = input.level.tube;
  const ids = [...new Set(input.tracks.map(track => track.actor))].sort((a, b) => a - b);
  if (ids.length === 0) {
    return { status: 'invalid', inputId: input.id, reasons: ['录制没有任何角色轨道。'] };
  }
  const tracks = ids.map(id => input.tracks.find(track => track.actor === id)!);
  const length = Math.max(1, ...tracks.map(track => track.actions.length));
  const posGrid = simulatePositions(input.level, tracks, ids, length);
  const attempts = entranceAttempts(posGrid, tube);

  // 临时试算：无回溯约束的原始直放。只用于诊断，绝不进入判定。
  const trial = runReplay(input, posGrid, {});

  if (attempts.length === 0) {
    return {
      status: 'idle', inputId: input.id,
      reasons: ['整条录制没有角色在时间管入口按互动寄出，时间管未被使用，无需收发闭环校验。'],
    };
  }

  const candidates: Candidate[] = [];
  const signatures = new Set<string>();
  type ClosureRun = { attempt: Attempt; receipt: number | null; replay: ReplayResult };
  const closureRuns: ClosureRun[] = [];

  for (const attempt of attempts) {
    const receiveTick = attempt.tick - tube.span;
    if (receiveTick < 0) {
      return {
        status: 'invalid', inputId: input.id,
        reasons: [`第 ${attempt.tick} 拍的寄送回送 ${tube.span} 拍后落在第 ${receiveTick} 拍，超出录制起点（第 0 拍），无法在本演出内接收。`],
      };
    }
    const receiverActors = receiveTick === 0 ? [] : receiversAtTick(posGrid, receiveTick, tube.mouth);
    const choiceOptions: (number | null)[] = receiverActors.length > 1
      ? receiverActors
      : [receiverActors[0] ?? null];

    for (const receipt of choiceOptions) {
      const replay = runReplay(input, posGrid, {
        arrival: { tick: receiveTick, at: tube.mouth, sendTick: attempt.tick, actor: attempt.actor },
        receiverChoice: receipt,
      });
      closureRuns.push({ attempt, receipt, replay });

      const sendMatches = replay.sends.length === 1 &&
        replay.sends[0].tick === attempt.tick && replay.sends[0].actor === attempt.actor;
      if (!sendMatches) continue;

      const signature = signatureOf(replay, attempt, receipt);
      if (signatures.has(signature)) continue;
      signatures.add(signature);
      candidates.push({
        id: `candidate-${candidates.length + 1}`,
        label: `方案 ${candidates.length + 1}（第 ${attempt.tick} 拍 · 分身 ${attempt.actor} 寄送${receipt !== null ? ` · 分身 ${receipt} 接收` : ''}）`,
        commitSend: attempt,
        receiptActor: receipt,
        beats: replay.beats,
        sends: replay.sends,
        arrivals: replay.arrivals,
        violations: [],
        signature,
      });
    }
  }

  if (candidates.length === 1) {
    return { status: 'consistent', inputId: input.id, candidate: candidates[0], trialBeats: trial.beats };
  }

  if (candidates.length >= 2) {
    const comparison = compareCandidates(candidates[0], candidates[1]);
    const firstDivergenceTick = comparison.find(diff => !diff.same)?.tick ?? 0;
    return { status: 'ambiguous', inputId: input.id, candidates, comparison, firstDivergenceTick, trialBeats: trial.beats };
  }

  // 没有任何自洽候选：针对主寄送尝试给出矛盾诊断。
  const primary = attempts[0];
  const receiveTick = primary.tick - tube.span;
  const run = closureRuns.find(item => item.attempt.tick === primary.tick && item.attempt.actor === primary.actor) ?? closureRuns[0];
  const closureBeats = run.replay.beats;
  const stateBeforeSend = closureBeats[primary.tick - 1]?.beacon ?? closureBeats.at(-1)!.beacon;
  const arrivalEvent = run.replay.arrivals[0];
  const earlyReceiptEvent = closureBeats
    .flatMap(row => row.events)
    .find(event => event.kind === 'pick' && event.tick >= receiveTick && event.tick <= primary.tick && event.actor !== primary.actor);
  const earlyReceiver = earlyReceiptEvent && eventIsPick(earlyReceiptEvent) ? earlyReceiptEvent.actor : null;

  let reason: string;
  if (stateBeforeSend.kind === 'held' && stateBeforeSend.actor !== primary.actor) {
    reason = `闭环要求第 ${receiveTick} 拍在接收口显现的信标被提早接收：分身 ${stateBeforeSend.actor} 取走信标并带离入口方向；到第 ${primary.tick} 拍，原寄件人分身 ${primary.actor} 虽站在入口，手中已没有同一枚信标，寄送动作不成立，因而第 ${receiveTick} 拍的接收缺少真实未来动作支撑。`;
  } else if (stateBeforeSend.kind === 'ground') {
    reason = `到第 ${primary.tick} 拍寄送时刻，信标位于地面 (${stateBeforeSend.at.x},${stateBeforeSend.at.y})，分身 ${primary.actor} 并未实际持有，不满足寄送前提。`;
  } else if (stateBeforeSend.kind === 'sent') {
    reason = `信标在第 ${stateBeforeSend.sendTick} 拍已进入时间管，同一演出不能第二次寄送。`;
  } else {
    reason = `第 ${primary.tick} 拍的寄送前提（实际持有并站在入口）在闭环传播后不成立。`;
  }

  const chain: ChainNode[] = [];
  if (arrivalEvent) {
    chain.push({ tick: receiveTick, kind: 'receive', text: `时间管接收：第 ${primary.tick} 拍的寄送应在第 ${receiveTick} 拍把信标送回 (${tube.mouth.x},${tube.mouth.y})` });
  }
  if (earlyReceiptEvent && eventIsPick(earlyReceiptEvent)) {
    chain.push({ tick: earlyReceiptEvent.tick, kind: 'early-receipt', text: `提早接收：分身 ${earlyReceiptEvent.actor} 在接收口拾取信标并带走` });
  }
  for (const row of closureBeats) {
    for (const event of row.events) {
      if (event.kind === 'take') chain.push({ tick: event.tick, kind: 'handoff', text: eventText(event) });
      if (event.kind === 'miss' && event.tick === primary.tick && event.actor === primary.actor) {
        chain.push({ tick: primary.tick, kind: 'contradiction', text: `矛盾爆发：${eventText(event)}` });
      }
    }
  }
  chain.push({
    tick: primary.tick, kind: 'contradiction',
    text: `第 ${primary.tick} 拍矛盾：分身 ${primary.actor} 站在入口但未持有信标，无法完成寄送 → 第 ${receiveTick} 拍的接收无真实未来动作`,
  });

  return {
    status: 'contradiction', inputId: input.id,
    contradiction: {
      beat: primary.tick,
      rootCauseBeat: earlyReceiptEvent ? earlyReceiptEvent.tick : receiveTick,
      sendTick: primary.tick,
      receiveTick,
      sender: primary.actor,
      earlyReceiver,
      reason,
      chain,
      trialBeats: trial.beats,
      closureBeats,
    },
  };
}

function eventIsPick(event: TubeLedgerEvent): event is Extract<TubeLedgerEvent, { kind: 'pick' }> {
  return event.kind === 'pick';
}

// ---------------------------------------------------------------- 选定后判定

/** 只有用户从 ambiguous/consistent 结果中选定一套完整回放后，才做关卡判定。 */
export function selectCandidate(
  input: TubePerformanceInput,
  verdict: TubeVerdict,
  candidateId: string,
): SelectedRecording | null {
  let candidate: Candidate | undefined;
  if (verdict.status === 'consistent') candidate = verdict.candidate;
  if (verdict.status === 'ambiguous') candidate = verdict.candidates.find(item => item.id === candidateId);
  if (!candidate) return null;
  return { candidate, judgment: evaluateCommitted(input, candidate) };
}

/** 对已选定的完整回放执行管内规则判定；临时试算回放永远不会进入这里。 */
export function evaluateCommitted(input: TubePerformanceInput, candidate: Candidate): CommittedJudgment {
  const tube = input.level.tube;
  const checks: { id: string; label: string; pass: boolean; detail: string }[] = [];

  checks.push({
    id: 'single-beacon', label: '全程同一枚信标、每拍唯一归属', pass: true,
    detail: `共 ${candidate.beats.length} 个拍界，每拍信标状态唯一（地面/持有/管内），无双重归属。`,
  });

  const send = candidate.sends[0];
  const sendCountOk = candidate.sends.length === 1;
  checks.push({
    id: 'single-send', label: '每场演出最多一次寄送', pass: sendCountOk,
    detail: sendCountOk
      ? `仅第 ${send.tick} 拍由分身 ${send.actor} 在入口寄出一次。`
      : `检测到 ${candidate.sends.length} 次寄送。`,
  });

  if (send) {
    const before = candidate.beats[send.tick - 1]?.beacon;
    const heldBySender = before?.kind === 'held' && before.actor === send.actor;
    checks.push({
      id: 'send-precondition', label: '寄出时实际持有并站在入口', pass: heldBySender,
      detail: heldBySender
        ? `第 ${send.tick - 1} 拍界信标确由分身 ${send.actor} 持有，第 ${send.tick} 拍其位于入口 (${send.at.x},${send.at.y})。`
        : `寄送前一拍信标状态为 ${before ? beaconSummary(before).text : '缺失'}，不满足持有前提。`,
    });
  }

  const arrival = candidate.arrivals[0];
  if (send && arrival && tube) {
    const gapOk = arrival.tick === send.tick - tube.span && samePoint(arrival.at, tube.mouth);
    checks.push({
      id: 'receive-backed', label: '三步前的接收由真实未来寄送支撑', pass: gapOk,
      detail: gapOk
        ? `寄送第 ${send.tick} 拍 → 接收第 ${arrival.tick} 拍（差 ${tube.span} 拍），接收口 (${arrival.at.x},${arrival.at.y}) 与管端一致。`
        : `收发拍差或接收口不符：寄送 ${send.tick} / 接收 ${arrival.tick} / 跨度 ${tube.span}。`,
    });
  } else {
    checks.push({ id: 'receive-backed', label: '三步前的接收由真实未来寄送支撑', pass: false, detail: '缺少配对的接收事件。' });
  }

  const violationOk = candidate.violations.length === 0;
  checks.push({
    id: 'closure', label: '闭环传播无矛盾', pass: violationOk,
    detail: violationOk ? '施加接收约束后寄送依然成立，回放可同时满足寄送与接收。' : candidate.violations.join('；'),
  });

  const ok = checks.every(check => check.pass);
  return {
    ok,
    checks,
    summary: ok
      ? '选定回放通过全部时间管一致性判定：寄送与接收构成自洽交接，可作为本演出的正式回放。'
      : '选定回放未通过一致性判定，不能交给关卡结算。',
  };
}

/** 把已保存的三轮录制轨道适配为一次时间管演出输入。 */
export function performanceFromTapes(id: string, title: string, level: Level, tapes: readonly Tape[]): TubePerformanceInput {
  return {
    id,
    title,
    level,
    tracks: tapes.map(tape => ({ actor: tape.id, actions: tape.frames.map(frame => frame.action) })),
  };
}
