/**
 * 导出双解录制的选定结果：
 * 读取 recordings/tube/03-ambiguous-two-outcomes.json → 求解 → 选定 candidate-1
 * （分身 1 完成接收并寄送）→ 把选定的完整逐拍回放与关卡判定写入
 * recordings/tube/selected-ambiguous.json。
 * 运行：node scripts/export-selection.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import {
  resolvePerformance,
  selectCandidate,
  compareCandidates,
} from '../src/features/tube/lib/engine.ts';
import type { TubePerformanceInput } from '../src/features/tube/lib/engine.ts';

const artifactPath = new URL('../recordings/tube/03-ambiguous-two-outcomes.json', import.meta.url);
const raw = JSON.parse(readFileSync(artifactPath, 'utf8')) as any;
const input: TubePerformanceInput = {
  id: raw.id,
  title: raw.title,
  level: raw.level,
  tracks: raw.tracks.map((track: any) => ({ actor: track.actor, actions: track.actions })),
};

const verdict = resolvePerformance(input);
if (verdict.status !== 'ambiguous') throw new Error('期望 ambiguous 判定，实际 ' + verdict.status);
const chosen = selectCandidate(input, verdict, 'candidate-1');
if (!chosen) throw new Error('candidate-1 不存在或无法选定');

const comparison = compareCandidates(verdict.candidates[0], verdict.candidates[1]);
const selection = {
  schema: 'echo-relay.tube-selection/v1',
  sourceRecording: 'recordings/tube/03-ambiguous-two-outcomes.json',
  inputId: input.id,
  decision: '同一输入存在两套自洽交接，逐拍对照后选定方案 A（candidate-1）作为本演出的正式回放。',
  rationale: '方案 A 由编号最小的原轮角色分身 1 在第 3 拍接收管回信标、第 6 拍站在入口寄出，与“原持有者”叙事一致；两套方案的一致性判定均通过，选择是演出层面的取舍而非对错。',
  selectedCandidateId: chosen.candidate.id,
  comparison: {
    firstDivergenceTick: verdict.firstDivergenceTick,
    differingTicks: comparison.filter(diff => !diff.same).map(diff => diff.tick),
  },
  judgment: chosen.judgment,
  selectedReplay: {
    id: chosen.candidate.id,
    label: chosen.candidate.label,
    commitSend: chosen.candidate.commitSend,
    receiptActor: chosen.candidate.receiptActor,
    sends: chosen.candidate.sends,
    arrivals: chosen.candidate.arrivals,
    beats: chosen.candidate.beats,
  },
};

const outPath = new URL('../recordings/tube/selected-ambiguous.json', import.meta.url);
writeFileSync(outPath, JSON.stringify(selection, null, 2) + '\n', 'utf8');
console.log('已写入 recordings/tube/selected-ambiguous.json');
console.log('判定：', chosen.judgment.summary);
