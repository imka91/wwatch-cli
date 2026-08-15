import { pathToFileURL } from 'node:url';

import { formatDelta, formatUnits, normalizeAddress } from './balance.ts';
import type { BalanceSnapshot } from './balance.ts';
import { RpcClient } from './rpc.ts';

const DEFAULT_RPC = 'http://localhost:8545';
const DEFAULT_INTERVAL_SECONDS = 12;

export interface CliOptions {
  address: string;
  rpc: string;
  intervalMs: number;
  decimals: number;
  once: boolean;
  json: boolean;
  help: boolean;
}

export function usage(): string {
  return [
    'Usage: wwatch <address> [options]',
    '  --rpc <url>         JSON-RPC endpoint (default http://localhost:8545)',
    '  --interval <sec>    Poll interval in seconds (default 12)',
    '  --decimals <n>      Display decimals (default 18)',
    '  --once              Read once and exit',
    '  --json              Emit one JSON object per reading',
    '  --help              Show this help',
  ].join('\n');
}

export function parseArgs(
  argv: string[],
  env: Record<string, string | undefined> = process.env,
): CliOptions {
  const envInterval = Number(env.WATCH_INTERVAL ?? DEFAULT_INTERVAL_SECONDS);
  const options: CliOptions = {
    address: '',
    rpc: env.WATCH_RPC ?? DEFAULT_RPC,
    intervalMs:
      Number.isFinite(envInterval) && envInterval > 0
        ? Math.round(envInterval * 1000)
        : DEFAULT_INTERVAL_SECONDS * 1000,
    decimals: 18,
    once: false,
    json: false,
    help: false,
  };
  const positional: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '--once') {
      options.once = true;
      continue;
    }
    if (arg === '--json') {
      options.json = true;
      continue;
    }
    if (arg === '--rpc') {
      const value = argv[++index];
      if (!value) {
        throw new Error('--rpc requires a value');
      }
      options.rpc = value;
      continue;
    }
    if (arg === '--interval') {
      const value = argv[++index];
      const seconds = Number(value);
      if (!value || !Number.isFinite(seconds) || seconds <= 0) {
        throw new Error('--interval requires a positive number');
      }
      options.intervalMs = Math.round(seconds * 1000);
      continue;
    }
    if (arg === '--decimals') {
      const value = argv[++index];
      const decimals = Number(value);
      if (!value || !Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
        throw new Error('--decimals requires an integer from 0 to 36');
      }
      options.decimals = decimals;
      continue;
    }
    if (arg.startsWith('--')) {
      throw new Error(`unknown option: ${arg}`);
    }
    positional.push(arg);
  }

  if (options.help) {
    return options;
  }
  if (positional.length !== 1) {
    throw new Error('expected exactly one address');
  }
  options.address = normalizeAddress(positional[0]);
  if (!/^https?:\/\//i.test(options.rpc)) {
    throw new Error('rpc url must start with http:// or https://');
  }
  return options;
}

function toJsonLine(
  snapshot: BalanceSnapshot,
  previous: BalanceSnapshot | null,
  decimals: number,
): string {
  const deltaWei = previous ? snapshot.wei - previous.wei : 0n;
  return JSON.stringify({
    address: snapshot.address,
    wei: snapshot.wei.toString(),
    eth: formatUnits(snapshot.wei, decimals, 6),
    block: snapshot.block,
    deltaWei: deltaWei.toString(),
    deltaEth: formatUnits(deltaWei, decimals, 6),
  });
}

async function readSnapshot(client: RpcClient, address: string): Promise<BalanceSnapshot> {
  const [wei, block] = await Promise.all([
    client.getBalance(address),
    client.getBlockNumber(),
  ]);
  return { address, wei, block };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runWatch(
  options: CliOptions,
  write: (line: string) => void = console.log,
): Promise<void> {
  const client = new RpcClient({ url: options.rpc });
  let previous: BalanceSnapshot | null = null;
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  try {
    while (!stopped) {
      const snapshot = await readSnapshot(client, options.address);
      if (options.json) {
        write(toJsonLine(snapshot, previous, options.decimals));
      } else if (!previous) {
        write(
          `balance ${formatUnits(snapshot.wei, options.decimals, 6)} ETH at block ${snapshot.block ?? 'unknown'} (initial)`,
        );
      } else {
        const delta = snapshot.wei - previous.wei;
        write(
          `balance ${formatUnits(snapshot.wei, options.decimals, 6)} ETH at block ${snapshot.block ?? 'unknown'} (delta ${formatDelta(delta, options.decimals, 6)} ETH)`,
        );
      }
      previous = snapshot;
      if (options.once || stopped) {
        break;
      }
      await sleep(options.intervalMs);
    }
  } finally {
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
  }
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  if (options.help) {
    console.log(usage());
    return 0;
  }
  try {
    await runWatch(options);
    return 0;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => {
    process.exitCode = code;
  });
}
