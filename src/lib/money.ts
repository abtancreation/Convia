const naira = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

export function formatNaira(amount: number): string {
  return amount === 0 ? "Free" : `₦${naira.format(amount)}`;
}
