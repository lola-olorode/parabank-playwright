/**
 * Money helpers.
 *
 * Balances are compared in whole cents: 515.5 - 100.1 in floating point is
 * 415.40000000000003, which would make an exact equality check flaky for
 * no business reason.
 */

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * Parses the currency text the UI shows ("$1,234.50", "-$5.00", "($5.00)")
 * into a number.
 */
export function parseCurrency(text: string): number {
  const trimmed = text.trim();
  const negative = trimmed.startsWith('-') || /^\(.*\)$/.test(trimmed);
  const digits = trimmed.replace(/[^0-9.]/g, '');
  if (digits === '' || Number.isNaN(Number(digits))) {
    throw new Error(`Not a currency amount: '${text}'`);
  }
  const value = Number(digits);
  return negative ? -value : value;
}

/** Formats like the ParaBank UI does: $1,234.50 / -$5.00 */
export function formatCurrency(amount: number): string {
  const formatted = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? '-' : ''}$${formatted}`;
}
