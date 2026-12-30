const naira = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

export function formatNaira(amount: number): string {
  return amount === 0 ? "Free" : `₦${naira.format(amount)}`;
}

/** "₦85.2M" for tight spaces. */
export function formatCompactNaira(amount: number): string {
  const trim = (value: number) => value.toFixed(1).replace(/\.0$/, "");
  // Rounding must not turn 999,960 into "1000K".
  if (amount >= 999_950) return `₦${trim(amount / 1_000_000)}M`;
  if (amount >= 100_000) return `₦${trim(amount / 1_000)}K`;
  return `₦${naira.format(amount)}`;
}
