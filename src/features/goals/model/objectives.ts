import type { World } from '../../../shared/document';

export function relayProgress(world: World) {
  let last = 1;
  for (const handoff of world.handoffs) {
    if (handoff.from === last && handoff.to === last + 1) last++;
  }
  return last - 1;
}

const roundHints = [
  '先到北侧信标旁，互动拾取。然后停在踏板 A 上，守住第一道闸门。',
  '等分身 1 拾取信标，在它身旁互动接过信标，再去踏板 B。',
  '在分身 2 身边接过信标，沿中间通道穿过双门，前往出口。',
];

export function hintForRound(round: number) {
  return roundHints[round - 1];
}
