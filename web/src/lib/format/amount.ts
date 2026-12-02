/** Groups of three digits, counted from the right of the whole-number part. */
const THOUSANDS_BOUNDARY = /\B(?=(\d{3})+(?!\d))/g;

/**
 * An amount with two decimals and a space as the thousands separator, no currency
 * symbol (e.g. 1284500 → "1 284 500.00"). A missing or unreadable amount shows as "".
 */
export function formatAmount(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '';
  }
  const roundedMagnitude = Math.abs(amount).toFixed(2);
  // toFixed switches to exponent notation from 1e21 up; show such a value as sent.
  if (roundedMagnitude.includes('e')) return String(amount);
  const [wholePart, decimalPart] = roundedMagnitude.split('.');
  const groupedWholePart = wholePart.replace(THOUSANDS_BOUNDARY, ' ');
  // A tiny negative that rounds to 0.00 shows without a minus sign.
  const sign = amount < 0 && Number(roundedMagnitude) !== 0 ? '-' : '';
  return `${sign}${groupedWholePart}.${decimalPart}`;
}
