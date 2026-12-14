/** Up to 5 digits a cell passes through before landing (fewer when close). */
export function flapSequence(from: string | undefined, to: string): string[] {
  if (from === undefined || !/\d/.test(from) || !/\d/.test(to) || from === to) return [to];
  const a = Number(from);
  const b = Number(to);
  const steps = (b - a + 10) % 10;
  const path: string[] = [];
  for (let k = 1; k <= steps; k += 1) path.push(String((a + k) % 10));
  return path.slice(-6);
}
