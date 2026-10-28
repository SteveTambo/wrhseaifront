export function roundedShares(values: number[]): number[] {
  const weights = values.map((value) =>
    Number.isFinite(value) ? Math.max(value, 0) : 0,
  );
  const total = weights.reduce((sum, value) => sum + value, 0);
  if (!total) return weights.map(() => 0);

  const exactShares = weights.map((value) => (value / total) * 100);
  const shares = exactShares.map(Math.floor);
  const remainder = 100 - shares.reduce((sum, value) => sum + value, 0);
  const priority = exactShares
    .map((value, index) => ({ index, fraction: value - shares[index] }))
    .sort((left, right) => right.fraction - left.fraction);

  for (let index = 0; index < remainder; index += 1) {
    shares[priority[index].index] += 1;
  }

  return shares;
}
