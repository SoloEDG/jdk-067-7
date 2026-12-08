import type { Level } from '../../../shared/document';
import type { TubePerformanceInput } from './engine';

/**
 * 三条随应用分发的时间管录制（与 recordings/tube/*.json 同源同义，
 * scripts/verify-tube.ts 会交叉校验 JSON、夹具与真实 station 三者一致）。
 *
 * 几何：接收口/信标基座 M=(1,2)，入口 E=(3,2)，跨度 span=3。
 * 所有动作脚本均为“输入”，引擎只认动作，不认 outcomes —— 与真实录制等价。
 */

const stationLevel: Level = {
  name: '双门中继站',
  map: [
    '#############',
    '#....#...#..#',
    '#....#...#..#',
    '#....#...#..#',
    '#...........#',
    '#....#...#..#',
    '#....#...#..#',
    '#....#...#..#',
    '#############',
  ],
  spawn: { x: 1, y: 4 },
  beacon: { x: 1, y: 2 },
  exit: { x: 11, y: 4 },
  gates: { A: { x: 5, y: 4 }, B: { x: 9, y: 4 } },
  plates: { A: { x: 2, y: 2 }, B: { x: 2, y: 6 } },
  tube: {
    id: 'T3',
    name: '三步时间管',
    entrance: { x: 3, y: 2 },
    mouth: { x: 1, y: 2 },
    span: 3,
  },
};

/**
 * 录制一（矛盾）：
 * 分身 1 第 3 拍拾取初始信标，沿 (1,2)→(2,2)→(3,2) 到入口，
 * 计划第 8 拍寄出（对应接收拍 5）。
 * 分身 2 第 2 拍就守在接收口 (1,2)，第 5 拍（=8−3）提早互动，
 * 在闭环接收约束下取走管回信标并带离；第 8 拍分身 1 空着手站在入口，
 * 寄送失败 → 矛盾爆发于第 8 拍，起因是第 5 拍的提早接收。
 */
export const paradoxRecording: TubePerformanceInput = {
  id: 'tube-paradox-early-receipt',
  title: '矛盾录制 · 提早接收使原持有者错过寄送',
  level: stationLevel,
  tracks: [
    {
      actor: 1,
      actions: [
        'up', 'up', 'interact', // 1-3：到信标位并拾取
        'right', 'right',       // 4-5：经踏板 A 到入口 (3,2)
        'wait', 'wait',         // 6-7：守在入口
        'interact',             // 8：尝试寄出 s=8（接收拍 r=5）
        'wait', 'wait',
      ],
    },
    {
      actor: 2,
      actions: [
        'up', 'up',              // 1-2：提前到达接收口 (1,2)
        'wait', 'wait',          // 3-4：等待
        'interact',              // 5：提早接收 r=5，取走管回信标
        'down', 'down',          // 6-7：带信标撤回起点 (1,4)
        'wait', 'wait', 'wait',
      ],
    },
  ],
};

/**
 * 录制二（自洽）：单角色闭环。
 * 第 3 拍 = 接收拍（6−3），信标在接收口显现并被同一角色拾取；
 * 第 4、5 拍走到入口；第 6 拍实际持有、站在入口寄出。
 * 寄送与接收互为支撑，同一枚信标全程唯一归属。
 */
export const selfconsistentRecording: TubePerformanceInput = {
  id: 'tube-selfconsistent-handoff',
  title: '自洽录制 · 三步时间管闭环交接',
  level: stationLevel,
  tracks: [
    {
      actor: 1,
      actions: [
        'up', 'up',       // 1-2：到达接收口/信标基座 (1,2)
        'interact',       // 3：接收拍 r=3，拾取管回信标
        'right', 'right', // 4-5：到入口 (3,2)
        'interact',       // 6：寄送拍 s=6，持有且站在入口
        'wait', 'wait', 'wait', 'wait',
      ],
    },
  ],
};

/**
 * 录制三（同输入两解）：两条完全相同的轨道，第 3 拍两名角色同时在接收口
 * 互动（竞争接收），第 6 拍两人同在入口互动。求解器枚举两种单信标归属：
 * 方案 A：分身 1 接收并寄送；方案 B：分身 2 接收并寄送。
 * 两套回放都满足收发配对与唯一归属，可逐拍对照后选定一套作为正式演出。
 */
export const ambiguousRecording: TubePerformanceInput = {
  id: 'tube-ambiguous-two-outcomes',
  title: '双解录制 · 同一输入的两套自洽交接',
  level: stationLevel,
  tracks: [
    {
      actor: 1,
      actions: [
        'up', 'up', 'interact',
        'right', 'right', 'interact',
        'wait', 'wait', 'wait', 'wait',
      ],
    },
    {
      actor: 2,
      actions: [
        'up', 'up', 'interact',
        'right', 'right', 'interact',
        'wait', 'wait', 'wait', 'wait',
      ],
    },
  ],
};

export const tubePerformances: readonly TubePerformanceInput[] = [
  paradoxRecording,
  selfconsistentRecording,
  ambiguousRecording,
];

export const defaultTubePerformance = paradoxRecording;
