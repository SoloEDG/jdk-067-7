/**
 * DOM 交互冒烟（由 scripts/run-dom-smoke.sh 用 esbuild 打包、
 * scripts/dom-bootstrap.cjs 注入 jsdom 全局后运行）：
 * 真实挂载 TubeLab → 切换录制页签 → 在双解视图选定方案 A/B，
 * 验证选中态、判定清单与选定回放台账真的随点击出现。
 */
import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { TubeLab } from '../src/features/tube/ui/TubeLab';

const doc = globalThis.document as Document;
const container = doc.getElementById('root')!;
const root = createRoot(container);
const failures: string[] = [];

function assert(condition: unknown, message: string) {
  if (!condition) {
    failures.push(message);
    console.error('❌ ' + message);
  } else {
    console.log('✅ ' + message);
  }
}

function clickButtonContaining(text: string, scope: ParentNode = doc) {
  const button = [...scope.querySelectorAll('button')].find(item =>
    (item.textContent ?? '').includes(text),
  ) as HTMLButtonElement | undefined;
  if (!button) throw new Error('找不到按钮：' + text);
  act(() => {
    button.click();
  });
}

async function main() {
  await act(async () => {
    root.render(React.createElement(TubeLab, { tapes: [] }));
  });

  assert(doc.querySelector('[data-testid="tube-lab"]'), '默认挂载时间管校验台');
  assert(doc.querySelector('[data-testid="tube-verdict-contradiction"]'), '默认展示矛盾录制横幅');
  assert((doc.body.textContent ?? '').includes('矛盾：第 8 拍寄送不成立'), '矛盾文案标出第 8 拍');
  assert(doc.querySelector('tr.beat-contradiction[data-tick="8"]'), '第 8 拍行带矛盾高亮');
  assert(doc.querySelector('tr.beat-cause[data-tick="5"]'), '第 5 拍行带起因高亮');

  clickButtonContaining('三步时间管闭环交接');
  await act(async () => { await Promise.resolve(); });
  assert(doc.querySelector('[data-testid="tube-verdict-consistent"]'), '切换到自洽录制视图');
  assert(doc.querySelector('[data-testid="committed-judgment"]'), '自洽视图展示关卡判定清单');
  assert(doc.querySelectorAll('.judgment-checks .check-pass').length === 5, '自洽 5 项判定全部通过');

  clickButtonContaining('同一输入的两套自洽交接');
  await act(async () => { await Promise.resolve(); });
  assert(doc.querySelector('[data-testid="tube-verdict-ambiguous"]'), '切换到双解录制视图');
  const cardA = doc.querySelector('[data-testid="candidate-candidate-1"]');
  const cardB = doc.querySelector('[data-testid="candidate-candidate-2"]');
  assert(!!cardA && !!cardB, '渲染 A/B 两张候选卡');
  assert(doc.querySelectorAll('tr.compare-row.diff').length >= 4, '对照表至少 4 个分歧拍行');

  const chooseA = [...cardA!.querySelectorAll('button')].find(button =>
    (button.textContent ?? '').includes('选定这套演出'),
  ) as HTMLButtonElement;
  await act(async () => { chooseA.click(); });
  assert(cardA!.classList.contains('selected'), '点击后方案 A 卡片进入 selected 态');
  assert((doc.body.textContent ?? '').includes('已选定 方案 1'), '出现方案 A 的选定回放台账标题');
  assert(cardA!.querySelectorAll('.judgment-checks .check-pass').length === 5, '方案 A 选定后展示 5 项通过判定');

  const chooseB = [...cardB!.querySelectorAll('button')].find(button =>
    (button.textContent ?? '').includes('选定这套演出'),
  ) as HTMLButtonElement;
  await act(async () => { chooseB.click(); });
  assert(cardB!.classList.contains('selected'), '改选方案 B 后 B 卡片进入 selected 态');
  assert((doc.body.textContent ?? '').includes('已选定 方案 2'), '出现方案 B 的选定回放台账标题');

  await act(async () => { root.unmount(); });
  if (failures.length) {
    console.error(`\nDOM 交互冒烟失败 ${failures.length} 项`);
    process.exit(1);
  }
  console.log('\nDOM 交互冒烟全部通过 ✅');
  // jsdom/React 调度可能残留句柄，断言完成后显式退出。
  process.exit(0);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
