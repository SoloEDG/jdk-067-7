/**
 * SSR 冒烟：用 react-dom/server 把 TubeLab 的三种判定视图和整个 Workspace
 * 渲染成 HTML，确认新 UI 在真实 React 渲染路径下没有崩溃、关键标记齐全。
 * 由 scripts/run-smoke.sh 用 esbuild 打包后以 Node 运行（Node 直接擦除类型不支持 TSX）。
 */
import { renderToString } from 'react-dom/server';
import React from 'react';
import { TubeLab } from '../src/features/tube/ui/TubeLab';
import { Workspace } from '../src/app/Workspace';

let failures = 0;
function expectContains(name: string, html: string, needles: string[]) {
  // React SSR 会在文本与插值之间插入 <!-- --> 注释；比对纯文本前先去掉。
  const text = html.replace(/<!-- -->/g, '');
  const missing = needles.filter(needle => !text.includes(needle));
  if (missing.length) {
    failures++;
    console.error(`❌ ${name} 缺少标记: ${missing.join(' | ')}`);
  } else {
    console.log(`✅ ${name}（${html.length} 字符）包含 ${needles.length} 个关键标记`);
  }
}

const paradoxHtml = renderToString(React.createElement(TubeLab, { tapes: [] }));
expectContains('矛盾视图（默认）', paradoxHtml, [
  'tube-lab',
  'tube-verdict-contradiction',
  '第 8 拍寄送不成立',
  'data-tick="8"',
  'beat-contradiction',
  'tube-chain',
  '临时试算',
  '01-paradox-early-receipt.json',
]);

const goodHtml = renderToString(React.createElement(TubeLab, {
  tapes: [],
  initialFixtureId: 'tube-selfconsistent-handoff',
}));
expectContains('自洽视图', goodHtml, [
  'tube-verdict-consistent',
  '自洽交接成立：第 6 拍寄送 ↔ 第 3 拍接收',
  'committed-judgment',
  'check-pass',
  'data-tick="6"',
  'data-tick="3"',
]);

const ambiguousHtml = renderToString(React.createElement(TubeLab, {
  tapes: [],
  initialFixtureId: 'tube-ambiguous-two-outcomes',
}));
expectContains('双解对照视图', ambiguousHtml, [
  'tube-verdict-ambiguous',
  '两套自洽交接',
  'compare-table',
  'compare-row diff',
  'data-testid="candidate-candidate-1"',
  'data-testid="candidate-candidate-2"',
  '选定这套演出',
]);

const workspaceHtml = renderToString(React.createElement(Workspace));
expectContains('整个 Workspace 渲染', workspaceHtml, [
  '回声接力',
  '双门中继站',
  'tube-lab',
  '时间管校验台',
  '第 8 拍寄送不成立',
  'tube-mouth',
  'tube-entrance',
  'data-testid="tube-status"',
  '动作录制',
]);

if (failures) {
  console.error(`\nSSR 冒烟失败 ${failures} 项`);
  process.exit(1);
}
console.log('\nSSR 冒烟全部通过 ✅');
