/**
 * 时间管录制 · 一致性校验（零依赖，Node 22 类型擦除直接运行）：
 *   node scripts/verify-tube.ts
 * 也可通过 npm run verify 运行。
 *
 * 它会：
 *  1. 加载 recordings/tube/*.json 三份录制 artifact；
 *  2. 交叉核对 JSON ↔ src 夹具 ↔ 真实 station 关卡三者几何/动作一致；
 *  3. 用引擎求解并断言期望判定（矛盾拍 / 自洽 / 双解）；
 *  4. 验证“试算信标不进入判定”的边界（矛盾结果无法被选定为正式回放）；
 *  5. 打印逐拍台账，供 REPORT.md 引用。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  resolvePerformance,
  selectCandidate,
  evaluateCommitted,
  beaconSummary,
  eventText,
} from '../src/features/tube/lib/engine.ts';
import type { BeatLedger, TubeVerdict } from '../src/features/tube/lib/engine.ts';
import { tubePerformances } from '../src/features/tube/lib/fixtures.ts';
import { station } from '../src/features/scene/model/level.ts';

const dir = new URL('../recordings/tube/', import.meta.url);
const loadJson = (name: string) => JSON.parse(readFileSync(new URL(name, dir), 'utf8')) as any;

const files = [
  '01-paradox-early-receipt.json',
  '02-selfconsistent-handoff.json',
  '03-ambiguous-two-outcomes.json',
] as const;

const failures: string[] = [];
function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`  ❌ ${name}\n     ${(error as Error).message}`);
  }
}

function jsonInput(json: any) {
  return {
    id: json.id,
    title: json.title,
    level: json.level,
    tracks: json.tracks.map((track: any) => ({ actor: track.actor, actions: track.actions })),
  };
}

function renderLedger(beats: readonly BeatLedger[], opts: { mark?: Record<number, string> } = {}) {
  const lines: string[] = [];
  for (const row of beats) {
    const actors = row.actors.map(a => {
      const blocked = a.blocked ? ` BLOCKED:${a.blocked}` : '';
      return `A${a.actor}[${a.action} ${a.from.x},${a.from.y}→${a.to.x},${a.to.y}${blocked}]`;
    }).join(' ');
    const mark = opts.mark?.[row.tick] ? `  ◀ ${opts.mark[row.tick]}` : '';
    const events = row.events.length ? ` | ${row.events.map(eventText).join('；')}` : '';
    lines.push(`t${String(row.tick).padStart(2, '0')} ${actors} | 信标:${beaconSummary(row.beacon).text}${events}${mark}`);
  }
  return lines.join('\n');
}

console.log('\n=== 1. artifact / 夹具 / station 一致性 ===');
const jsonRecords = files.map(loadJson);
jsonRecords.forEach((json, index) => {
  const fixture = tubePerformances[index];
  check(`${files[index]} 与 TS 夹具 ${fixture.id} 同输入`, () => {
    assert.deepEqual(jsonInput(json), { id: fixture.id, title: fixture.title, level: fixture.level, tracks: fixture.tracks });
  });
  check(`${files[index]} 关卡几何与真实 station（含时间管）一致`, () => {
    assert.deepEqual(json.level, station);
  });
});

console.log('\n=== 2. 录制一：提早接收矛盾 ===');
const paradoxJson = jsonRecords[0];
const paradoxInput = jsonInput(paradoxJson);
const paradoxVerdict: TubeVerdict = resolvePerformance(paradoxInput);
check('判定为 contradiction', () => assert.equal(paradoxVerdict.status, 'contradiction'));
if (paradoxVerdict.status === 'contradiction') {
  const c = paradoxVerdict.contradiction;
  const a = paradoxJson.annotation;
  check(`矛盾爆发拍 = ${a.contradictionBeat}（实际 ${c.beat}）`, () => assert.equal(c.beat, a.contradictionBeat));
  check(`起因拍 = ${a.rootCauseBeat}（实际 ${c.rootCauseBeat}）`, () => assert.equal(c.rootCauseBeat, a.rootCauseBeat));
  check(`寄送拍 ${a.sendTick} / 接收拍 ${a.receiveTick}`, () => {
    assert.equal(c.sendTick, a.sendTick);
    assert.equal(c.receiveTick, a.receiveTick);
  });
  check(`寄件人 ${a.sender} / 提早接收者 ${a.earlyReceiver}`, () => {
    assert.equal(c.sender, a.sender);
    assert.equal(c.earlyReceiver, a.earlyReceiver);
  });
  check('临时试算回放里第8拍确实“看似寄送成功”（该试算不得用于判定）', () => {
    const trialSend = c.trialBeats.flatMap(r => r.events).find(e => e.kind === 'tube-send' && e.tick === 8);
    assert.ok(trialSend, 'trial 中应存在第8拍 tube-send');
  });
  check('矛盾结果没有可选定的正式回放（selectCandidate 返回 null）', () => {
    assert.equal(selectCandidate(paradoxInput, paradoxVerdict, 'candidate-1'), null);
  });
  console.log('\n--- 矛盾录制 · 闭环传播逐拍台账（红拍=矛盾，第5拍=起因） ---');
  console.log(renderLedger(c.closureBeats, {
    mark: { 5: '起因：提早接收', 8: '矛盾：原持有者错过寄送' },
  }));
  console.log('\n--- 矛盾链条 ---');
  for (const node of c.chain) console.log(`  [第${node.tick}拍 · ${node.kind}] ${node.text}`);
  console.log(`\n结论：${c.reason}`);
}

console.log('\n=== 3. 录制二：自洽闭环交接 ===');
const goodJson = jsonRecords[1];
const goodInput = jsonInput(goodJson);
const goodVerdict = resolvePerformance(goodInput);
check('判定为 consistent', () => assert.equal(goodVerdict.status, 'consistent'));
if (goodVerdict.status === 'consistent') {
  const cand = goodVerdict.candidate;
  const a = goodJson.annotation;
  check(`唯一候选寄送拍 ${a.sendTick} / 接收拍 ${a.receiveTick}`, () => {
    assert.equal(cand.sends[0]?.tick, a.sendTick);
    assert.equal(cand.arrivals[0]?.tick, a.receiveTick);
    assert.equal(cand.sends.length, 1);
  });
  const selected = selectCandidate(goodInput, goodVerdict, cand.id)!;
  check('选定回放通过全部关卡一致性判定', () => assert.equal(selected.judgment.ok, true));
  for (const checkItem of selected.judgment.checks) {
    check(`判定项「${checkItem.label}」`, () => assert.equal(checkItem.pass, true, checkItem.detail));
  }
  console.log('\n--- 自洽录制 · 完整回放逐拍台账（同时满足寄送与接收） ---');
  console.log(renderLedger(cand.beats, {
    mark: { 3: '接收拍 r=3', 6: '寄送拍 s=6' },
  }));
  console.log(`\n关卡判定：${selected.judgment.summary}`);
}

console.log('\n=== 4. 录制三：同输入两种自洽交接 + 逐拍对照 + 选定 ===');
const ambiguousJson = jsonRecords[2];
const ambiguousInput = jsonInput(ambiguousJson);
const ambiguousVerdict = resolvePerformance(ambiguousInput);
check('判定为 ambiguous', () => assert.equal(ambiguousVerdict.status, 'ambiguous'));
if (ambiguousVerdict.status === 'ambiguous') {
  const a = ambiguousJson.annotation;
  check(`恰有 ${a.candidateCount} 套自洽候选（实际 ${ambiguousVerdict.candidates.length}）`, () => {
    assert.equal(ambiguousVerdict.candidates.length, a.candidateCount);
  });
  check(`首次分歧在第 ${a.firstDivergenceTick} 拍（实际 ${ambiguousVerdict.firstDivergenceTick}）`, () => {
    assert.equal(ambiguousVerdict.firstDivergenceTick, a.firstDivergenceTick);
  });
  const [planA, planB] = ambiguousVerdict.candidates;
  check('方案A：分身1接收并寄送', () => {
    assert.equal(planA.receiptActor, 1);
    assert.equal(planA.sends[0]?.actor, 1);
  });
  check('方案B：分身2接收并寄送', () => {
    assert.equal(planB.receiptActor, 2);
    assert.equal(planB.sends[0]?.actor, 2);
  });
  const diffRows = ambiguousVerdict.comparison.filter(d => !d.same).map(d => d.tick);
  check('逐拍对照的分歧拍集合包含第3拍与第6拍', () => {
    assert.ok(diffRows.includes(3), `分歧拍: ${diffRows.join(',')}`);
    assert.ok(diffRows.includes(6), `分歧拍: ${diffRows.join(',')}`);
  });
  for (const candidate of ambiguousVerdict.candidates) {
    const selected = selectCandidate(ambiguousInput, ambiguousVerdict, candidate.id)!;
    check(`选定 ${candidate.label} 后判定通过`, () => assert.equal(selected.judgment.ok, true));
  }
  // 报告选定方案 A（candidate-1）作为正式演出
  const chosen = selectCandidate(ambiguousInput, ambiguousVerdict, 'candidate-1')!;
  check('报告选定 candidate-1 并可得到正式判定', () => assert.equal(chosen.candidate.id, 'candidate-1'));
  console.log('\n--- 两套演出逐拍对照（A=candidate-1 / B=candidate-2） ---');
  for (const diff of ambiguousVerdict.comparison) {
    if (diff.tick === 0) continue;
    const flag = diff.same ? '同' : '异';
    console.log(`t${String(diff.tick).padStart(2, '0')} [${flag}] A:${diff.a.text}${diff.eventsA.length ? ' / ' + diff.eventsA.join('；') : ''}`);
    if (!diff.same) console.log(`       B:${diff.b.text}${diff.eventsB.length ? ' / ' + diff.eventsB.join('；') : ''}`);
  }
  console.log('\n--- 选定方案 A 的完整台账 ---');
  console.log(renderLedger(chosen.candidate.beats, { mark: { 3: '分歧起点：分身1接收', 6: '分身1寄送' } }));
  console.log(`\n选定判定：${chosen.judgment.summary}`);
}

console.log('\n=== 5. 引擎对 TS 夹具直接求解（应用内路径） ===');
for (const performance of tubePerformances) {
  const verdict = resolvePerformance(performance);
  console.log(`  · ${performance.id} → ${verdict.status}`);
  assert.ok(['consistent', 'ambiguous', 'contradiction'].includes(verdict.status));
}

console.log('\n========================================');
if (failures.length) {
  console.error(`校验失败 ${failures.length} 项：\n - ${failures.join('\n - ')}`);
  process.exit(1);
}
console.log('全部时间管录制校验通过 ✅');
