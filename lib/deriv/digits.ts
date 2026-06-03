export type DigitTone = "high" | "low" | "neutral";

export type DigitStat = {
  n: number;
  pct: number;
  tone: DigitTone;
};

export function getLastDigit(price: number): number {
  const text = Math.abs(price).toFixed(2);
  return parseInt(text[text.length - 1] ?? "0", 10);
}

export function emptyDigitStats(): DigitStat[] {
  return Array.from({ length: 10 }, (_, n) => ({
    n,
    pct: 10,
    tone: "neutral" as const,
  }));
}

export function analyzeDigitStats(prices: number[]): DigitStat[] {
  if (prices.length === 0) return emptyDigitStats();

  const counts = Array(10).fill(0);
  for (const price of prices) {
    counts[getLastDigit(price)]++;
  }

  const total = prices.length;
  const pcts = counts.map((count) => (count / total) * 100);

  let maxIdx = 0;
  let minIdx = 0;
  for (let i = 1; i < 10; i++) {
    if (pcts[i] > pcts[maxIdx]) maxIdx = i;
    if (pcts[i] < pcts[minIdx]) minIdx = i;
  }

  return counts.map((_, n) => ({
    n,
    pct: pcts[n],
    tone: n === maxIdx ? "high" : n === minIdx ? "low" : "neutral",
  }));
}
