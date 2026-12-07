export const tickMs = 250;
export const roundTicks = 60;
export const roundLimit = 3;

export function seconds(tick: number) {
  return (tick * tickMs / 1000).toFixed(2);
}
