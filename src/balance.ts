export interface BalanceSnapshot {
  address: string;
  wei: bigint;
  block: number | null;
}

export function normalizeAddress(input: string): string {
  const value = input.trim().toLowerCase();
  if (!/^0x[0-9a-f]{1,64}$/.test(value)) {
    throw new Error(`invalid address: ${input}`);
  }
  return value;
}

export function parseQuantity(value: string): bigint {
  if (!/^0x[0-9a-f]+$/i.test(value)) {
    throw new Error(`invalid quantity: ${value}`);
  }
  return BigInt(value);
}

export function formatUnits(wei: bigint, decimals = 18, precision = 6): string {
  if (decimals < 0 || decimals > 36) {
    throw new Error('decimals must be between 0 and 36');
  }
  if (precision < 0 || precision > 18) {
    throw new Error('precision must be between 0 and 18');
  }
  const negative = wei < 0n;
  const absolute = negative ? -wei : wei;
  const base = 10n ** BigInt(decimals);
  const whole = absolute / base;
  const fraction = absolute % base;
  let fractionText = fraction.toString().padStart(decimals, '0');
  if (precision === 0) {
    fractionText = '';
  } else {
    fractionText = fractionText.slice(0, precision).padEnd(precision, '0');
  }
  const sign = negative ? '-' : '';
  return precision === 0 ? `${sign}${whole}` : `${sign}${whole}.${fractionText}`;
}

export function formatDelta(delta: bigint, decimals = 18, precision = 6): string {
  if (delta === 0n) {
    return formatUnits(0n, decimals, precision);
  }
  const sign = delta > 0n ? '+' : '-';
  const absolute = delta < 0n ? -delta : delta;
  return `${sign}${formatUnits(absolute, decimals, precision)}`;
}

export function computeDelta(previous: bigint, next: bigint): bigint {
  return next - previous;
}
