import { useMemo, useState } from 'react';
import type { Tape } from '../../../shared/document';
import { station } from '../../scene';
import {
  resolvePerformance,
  selectCandidate,
  performanceFromTapes,
  beaconSummary,
  eventText,
} from '../lib/engine';
import type {
  BeatLedger,
  BeatDiff,
  Candidate,
  CommittedJudgment,
  TubePerformanceInput,
  TubeVerdict,
} from '../lib/engine';
import {
  tubePerformances,
  paradoxRecording,
} from '../lib/fixtures';

type Source = Readonly<{ kind: 'fixture'; id: string }> | Readonly<{ kind: 'session' }>;
type Mark = Readonly<{ label: string; cls: string }>;
type Marks = Readonly<Record<number, Mark>>;

const actionGlyph: Record<string, string> = {
  up: '↑', down: '↓', left: '←', right: '→', wait: '·', interact: 'E',
};

export function TubeLab({ tapes, initialFixtureId }: { tapes: readonly Tape[]; initialFixtureId?: string }) {
  const [source, setSource] = useState<Source>(
    initialFixtureId && tubePerformances.some(performance => performance.id === initialFixtureId)
      ? { kind: 'fixture', id: initialFixtureId }
      : { kind: 'fixture', id: paradoxRecording.id },
  );
  const [chosen, setChosen] = useState<Record<string, string>>({});

  const input = useMemo<TubePerformanceInput | null>(() => {
    if (source.kind === 'session') {
      if (tapes.length === 0) return null;
      return performanceFromTapes('session-current', '当前录制的联合演出', station, tapes);
    }
    return tubePerformances.find(performance => performance.id === source.id) ?? tubePerformances[0];
  }, [source, tapes]);

  const verdict = useMemo<TubeVerdict | null>(
    () => (input ? resolvePerformance(input) : null),
    [input],
  );
  const chosenId = input ? (chosen[input.id] ?? null) : null;

  return <section className="tube-lab" aria-labelledby="tube-lab-title" data-testid="tube-lab">
    <header className="tube-lab-head">
      <div>
        <h2 id="tube-lab-title">时间管校验台 · 向前三步回送</h2>
        <p>接收拍 = 寄送拍 − 3；全程只有同一枚信标，每场演出最多一次寄送；寄送须实际持有并站在入口。临时试算信标不进入关卡判定。</p>
      </div>
      <div className="tube-rule-chips" aria-hidden="true">
        <span>单枚信标</span><span>≤1 次寄送</span><span>r = s − 3</span><span>试算不结算</span>
      </div>
    </header>

    <div className="tube-source-tabs" role="tablist" aria-label="选择时间管录制">
      {tubePerformances.map((performance, index) => (
        <button type="button" key={performance.id} role="tab" aria-selected={source.kind === 'fixture' && source.id === performance.id}
          className={'tube-tab' + (source.kind === 'fixture' && source.id === performance.id ? ' active' : '')}
          onClick={() => setSource({ kind: 'fixture', id: performance.id })}>
          <i>{['矛盾', '自洽', '双解'][index]}</i>
          <span>{performance.title.split(' · ')[1] ?? performance.title}</span>
        </button>
      ))}
      <button type="button" role="tab" aria-selected={source.kind === 'session'}
        className={'tube-tab session-tab' + (source.kind === 'session' ? ' active' : '')}
        disabled={tapes.length === 0}
        onClick={() => setSource({ kind: 'session' })}
        title={tapes.length === 0 ? '先在上方完成至少一轮录制' : '把当前已保存的各轮轨道作为一次联合演出校验'}>
        <i>当前</i><span>校验当前录制（{tapes.length} 条轨道）</span>
      </button>
    </div>

    {!verdict || !input ? (
      <div className="tube-empty">还没有可校验的录制：先在棋盘上完成一轮录制，或选择上方三条内置录制。</div>
    ) : verdict.status === 'contradiction' ? (
      <ContradictionView verdict={verdict} />
    ) : verdict.status === 'consistent' ? (
      <ConsistentView input={input} verdict={verdict} />
    ) : verdict.status === 'ambiguous' ? (
      <AmbiguousView input={input} verdict={verdict} chosenId={chosenId}
        onChoose={candidateId => setChosen(prev => ({ ...prev, [input.id]: candidateId }))} />
    ) : (
      <div className={'verdict-banner tone-' + verdict.status}>
        <strong>{verdict.status === 'idle' ? '时间管未被使用' : '录制无法校验'}</strong>
        <ul>{verdict.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
      </div>
    )}

    <p className="tube-artifact-note">
      录制原件：<code>recordings/tube/01-paradox-early-receipt.json</code>、
      <code>02-selfconsistent-handoff.json</code>、<code>03-ambiguous-two-outcomes.json</code>；
      可用 <code>npm run verify</code> 重跑全部断言与逐拍台账。
    </p>
  </section>;
}

function ContradictionView({ verdict }: { verdict: Extract<TubeVerdict, { status: 'contradiction' }> }) {
  const c = verdict.contradiction;
  const marks: Marks = {
    [c.rootCauseBeat]: { label: '起因 · 提早接收', cls: 'beat-cause' },
    [c.beat]: { label: '矛盾爆发 · 错过寄送', cls: 'beat-contradiction' },
  };
  const trialMarks: Marks = {
    [c.sendTick]: { label: '试算中看似寄送成功（不得据此判定）', cls: 'beat-trial' },
  };
  return <div className="tube-view">
    <div className="verdict-banner tone-bad" data-testid="tube-verdict-contradiction">
      <span className="verdict-glyph">✕</span>
      <div>
        <strong>矛盾：第 {c.beat} 拍寄送不成立</strong>
        <p>{c.reason}</p>
        <p className="verdict-beats">关键拍：<b className="tag-cause">第 {c.rootCauseBeat} 拍 提早接收（起因）</b>
          <span className="beat-arrow">→</span><b className="tag-contradiction">第 {c.beat} 拍 原持有者 {c.sender} 错过寄送（矛盾）</b></p>
      </div>
    </div>
    <ol className="tube-chain" aria-label="矛盾链条">
      {c.chain.map((node, index) => <li key={index} className={'chain-' + node.kind}>
        <span className="chain-tick">第 {node.tick} 拍</span><span>{node.text}</span>
      </li>)}
    </ol>
    <BeatTable beats={c.closureBeats} marks={marks} title="闭环传播完整台账（施加第 5 拍接收约束后的回放）" />
    <details className="trial-details">
      <summary>展开临时试算台账（无回溯约束的原始直放 —— 其中第 {c.sendTick} 拍会“看似成功”，该信标状态不交给关卡判定）</summary>
      <BeatTable beats={c.trialBeats} marks={trialMarks} />
    </details>
  </div>;
}

function ConsistentView({ input, verdict }: { input: TubePerformanceInput; verdict: Extract<TubeVerdict, { status: 'consistent' }> }) {
  const candidate = verdict.candidate;
  const selected = selectCandidate(input, verdict, candidate.id)!;
  const marks = marksForCandidate(candidate);
  return <div className="tube-view">
    <div className="verdict-banner tone-ok" data-testid="tube-verdict-consistent">
      <span className="verdict-glyph">✓</span>
      <div>
        <strong>自洽交接成立：第 {candidate.sends[0]?.tick} 拍寄送 ↔ 第 {candidate.arrivals[0]?.tick} 拍接收</strong>
        <p>寄送时分身 {candidate.sends[0]?.actor} 实际持有信标并站在入口；三步前接收口的信标由该真实未来动作送回，同一枚信标每拍只有一个归属。</p>
      </div>
    </div>
    <JudgmentChecks judgment={selected.judgment} />
    <BeatTable beats={candidate.beats} marks={marks} title="同时满足寄送与接收的完整回放（已作为正式录制）" />
  </div>;
}

function AmbiguousView({ input, verdict, chosenId, onChoose }: {
  input: TubePerformanceInput;
  verdict: Extract<TubeVerdict, { status: 'ambiguous' }>;
  chosenId: string | null;
  onChoose: (candidateId: string) => void;
}) {
  const chosenCandidate = verdict.candidates.find(candidate => candidate.id === chosenId) ?? null;
  return <div className="tube-view">
    <div className="verdict-banner tone-ambiguous" data-testid="tube-verdict-ambiguous">
      <span className="verdict-glyph">⇄</span>
      <div>
        <strong>同一输入存在 {verdict.candidates.length} 套自洽交接（首次分歧：第 {verdict.firstDivergenceTick} 拍）</strong>
        <p>两套演出都满足单信标、单次寄送与 r = s − 3 收发配对。请逐拍对照后选定其中一套；只有选定的完整回放会进入关卡判定。</p>
      </div>
    </div>
    <ComparisonTable comparison={verdict.comparison} />
    <div className="candidate-cards">
      {verdict.candidates.map(candidate => {
        const selected = selectCandidate(input, verdict, candidate.id)!;
        const active = chosenId === candidate.id;
        return <div key={candidate.id} className={'candidate-card' + (active ? ' selected' : '')} data-testid={`candidate-${candidate.id}`}>
          <h4>{candidate.label}</h4>
          <dl>
            <dt>接收拍 / 接收者</dt><dd>第 {candidate.arrivals[0]?.tick} 拍 · 分身 {candidate.receiptActor}</dd>
            <dt>寄送拍 / 寄件人</dt><dd>第 {candidate.sends[0]?.tick} 拍 · 分身 {candidate.sends[0]?.actor}（入口 {candidate.sends[0]?.at.x},{candidate.sends[0]?.at.y}）</dd>
            <dt>首次分歧</dt><dd>第 {verdict.firstDivergenceTick} 拍信标归属不同</dd>
          </dl>
          <button type="button" className={'primary choose-btn' + (active ? ' chosen' : '')}
            aria-pressed={active} onClick={() => onChoose(candidate.id)}>
            {active ? '✓ 已选定这套演出' : '选定这套演出'}
          </button>
          {active && <JudgmentChecks judgment={selected.judgment} />}
        </div>;
      })}
    </div>
    {chosenCandidate && <BeatTable beats={chosenCandidate.beats} marks={marksForCandidate(chosenCandidate)}
      title={`已选定 ${chosenCandidate.label} 的逐拍完整回放（关卡判定仅消费此回放）`} />}
  </div>;
}

function JudgmentChecks({ judgment }: { judgment: CommittedJudgment }) {
  return <ul className="judgment-checks" data-testid="committed-judgment">
    {judgment.checks.map(check => <li key={check.id} className={check.pass ? 'check-pass' : 'check-fail'}>
      <span aria-hidden="true">{check.pass ? '✓' : '✕'}</span>
      <div><strong>{check.label}</strong><small>{check.detail}</small></div>
    </li>)}
  </ul>;
}

function marksForCandidate(candidate: Candidate): Marks {
  const marks: Record<number, Mark> = {};
  for (const arrival of candidate.arrivals) {
    marks[arrival.tick] = { label: `接收拍 r=${arrival.tick}`, cls: 'beat-receive' };
  }
  for (const send of candidate.sends) {
    marks[send.tick] = { label: `寄送拍 s=${send.tick}`, cls: 'beat-send' };
  }
  return marks;
}

function BeatTable({ beats, marks, title }: { beats: readonly BeatLedger[]; marks?: Marks; title?: string }) {
  return <div className="beat-table-block">
    {title && <h4 className="beat-table-title">{title}</h4>}
    <div className="beat-table-scroll">
      <table className="beat-table">
        <thead><tr><th scope="col">拍</th><th scope="col">角色动作 · 位置</th><th scope="col">同一枚信标的唯一归属</th><th scope="col">本拍事件</th></tr></thead>
        <tbody>
          {beats.map(row => {
            const mark = marks?.[row.tick];
            return <tr key={row.tick} className={mark ? 'beat-row ' + mark.cls : 'beat-row'} data-tick={row.tick}>
              <th scope="row" className="tick-cell">
                <span className="tick-num">{row.tick}</span>
                {mark && <span className={'tick-mark ' + mark.cls}>{mark.label}</span>}
              </th>
              <td className="actors-cell">
                {row.actors.map(actor => <span key={actor.actor} className={'actor-line actor-' + actor.actor}>
                  <b>分身{actor.actor}</b>
                  <span className="action-glyph">{actionGlyph[actor.action] ?? '?'}</span>
                  <code>({actor.from.x},{actor.from.y})→({actor.to.x},{actor.to.y})</code>
                  {actor.blocked && <em className="blocked-tag">受阻 {actor.blocked}</em>}
                </span>)}
              </td>
              <td className="beacon-cell">{beaconSummary(row.beacon).text}</td>
              <td className="events-cell">
                {row.events.length ? row.events.map((event, index) => <span key={index} className={'event-line event-' + event.kind}>{eventText(event)}</span>)
                  : <span className="event-empty">—</span>}
              </td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
  </div>;
}

function ComparisonTable({ comparison }: { comparison: readonly BeatDiff[] }) {
  const rows = comparison.filter(diff => diff.tick > 0);
  return <div className="beat-table-block">
    <h4 className="beat-table-title">逐拍对照两套演出（高亮行为归属/事件不同的拍）</h4>
    <div className="beat-table-scroll">
      <table className="compare-table">
        <thead><tr><th scope="col">拍</th><th scope="col">方案 A（candidate-1）</th><th scope="col">方案 B（candidate-2）</th></tr></thead>
        <tbody>
          {rows.map(diff => <tr key={diff.tick} className={diff.same ? 'compare-row same' : 'compare-row diff'} data-tick={diff.tick}>
            <th scope="row" className="tick-cell">
              <span className="tick-num">{diff.tick}</span>
              {!diff.same && <span className="tick-mark beat-contradiction">分歧</span>}
            </th>
            <td>
              <div className="compare-beacon">{diff.a.text}</div>
              {diff.eventsA.map((text, i) => <span key={i} className="event-line">{text}</span>)}
            </td>
            <td>
              <div className="compare-beacon">{diff.b.text}</div>
              {diff.eventsB.map((text, i) => <span key={i} className="event-line">{text}</span>)}
            </td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </div>;
}
