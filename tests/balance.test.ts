import assert from 'node:assert/strict';
import test from 'node:test';

import {
  computeDelta,
  formatDelta,
  formatUnits,
  normalizeAddress,
  parseQuantity,
} from '../src/balance.ts';
import { parseArgs } from '../src/cli.ts';

test('normalizes address case and whitespace', () => {
  assert.equal(normalizeAddress(' 0xAbC '), '0xabc');
});

test('rejects malformed address', () => {
  assert.throws(() => normalizeAddress('abc'), /invalid address/);
});

test('parses hex quantities', () => {
  assert.equal(parseQuantity('0x10'), 16n);
  assert.throws(() => parseQuantity('10'), /invalid quantity/);
});

test('formats wei at six decimals', () => {
  assert.equal(formatUnits(1234500000000000000n), '1.234500');
  assert.equal(formatUnits(5n, 0, 0), '5');
});

test('formats large balances without precision loss', () => {
  assert.equal(formatUnits(123456789012345678901234567890n), '123456789012.345678');
});

test('rejects precision outside range', () => {
  assert.throws(() => formatUnits(1n, 18, 19), /precision/);
});

test('formats positive, negative, and zero deltas', () => {
  assert.equal(formatDelta(500000000000000000n), '+0.500000');
  assert.equal(formatDelta(-500000000000000000n), '-0.500000');
  assert.equal(formatDelta(0n), '0.000000');
});

test('computes balance delta', () => {
  assert.equal(computeDelta(10n, 7n), -3n);
});

test('parses cli defaults', () => {
  const options = parseArgs(['0xabc'], {});
  assert.equal(options.rpc, 'http://localhost:8545');
  assert.equal(options.intervalMs, 12000);
  assert.equal(options.decimals, 18);
  assert.equal(options.once, false);
  assert.equal(options.json, false);
});

test('parses cli flags', () => {
  const options = parseArgs(
    ['0xabc', '--rpc', 'http://localhost:9999', '--interval', '3', '--decimals', '6', '--once', '--json'],
    {},
  );
  assert.equal(options.rpc, 'http://localhost:9999');
  assert.equal(options.intervalMs, 3000);
  assert.equal(options.decimals, 6);
  assert.equal(options.once, true);
  assert.equal(options.json, true);
});

test('uses environment fallbacks', () => {
  const options = parseArgs(['0xabc'], {
    WATCH_RPC: 'http://localhost:7777',
    WATCH_INTERVAL: '5',
  });
  assert.equal(options.rpc, 'http://localhost:7777');
  assert.equal(options.intervalMs, 5000);
});

test('rejects invalid interval and address count', () => {
  assert.throws(() => parseArgs(['0xabc', '--interval', '0'], {}), /interval/);
  assert.throws(() => parseArgs([], {}), /exactly one address/);
});
