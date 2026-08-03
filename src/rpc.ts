import { parseQuantity } from './balance.ts';

export interface RpcClientOptions {
  url: string;
  timeoutMs?: number;
}

interface RpcError {
  code: number;
  message: string;
}

interface JsonRpcResponse<T> {
  jsonrpc?: string;
  id?: number;
  result?: T;
  error?: RpcError;
}

export class RpcClient {
  url: string;
  timeoutMs: number;
  nextId = 1;

  constructor(options: RpcClientOptions) {
    this.url = options.url;
    this.timeoutMs = options.timeoutMs ?? 5000;
  }

  async request<T>(method: string, params: unknown[]): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(this.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: this.nextId++,
          method,
          params,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`rpc http ${response.status}`);
      }
      const payload = (await response.json()) as JsonRpcResponse<T>;
      if (payload.error) {
        throw new Error(`rpc error ${payload.error.code}: ${payload.error.message}`);
      }
      if (payload.result === undefined) {
        throw new Error('rpc response missing result');
      }
      return payload.result;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(`rpc timeout after ${this.timeoutMs}ms`);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async getBalance(address: string): Promise<bigint> {
    const result = await this.request<string>('eth_getBalance', [address, 'latest']);
    return parseQuantity(result);
  }

  async getBlockNumber(): Promise<number> {
    const result = await this.request<string>('eth_blockNumber', []);
    const block = parseQuantity(result);
    if (block > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new Error('block number exceeds safe integer range');
    }
    return Number(block);
  }
}

export function createClient(url: string, timeoutMs = 5000): RpcClient {
  return new RpcClient({ url, timeoutMs });
}
