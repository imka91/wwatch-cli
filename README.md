# wwatch-cli

Poll an Ethereum-compatible JSON-RPC endpoint and print balance deltas for one address. The CLI uses the built-in fetch client and has no runtime dependencies.

## Quick start

```sh
node --experimental-strip-types src/cli.ts 0xabc --rpc http://localhost:8545 --interval 12
```

The first line prints the current balance. Later lines print changes. Use `--once` for a single reading.

## Flags

| Flag | Default | Description |
| --- | --- | --- |
| `--rpc <url>` | `http://localhost:8545` | JSON-RPC endpoint. |
| `--interval <seconds>` | `12` | Poll interval; values below 1 are rejected. |
| `--decimals <n>` | `18` | Display decimals for ETH values. |
| `--once` | off | Read once and exit. |
| `--json` | off | Emit one JSON object per reading. |
| `--help` | off | Print usage and exit. |

Environment variables:

| Variable | Purpose |
| --- | --- |
| `WATCH_RPC` | Fallback RPC URL when `--rpc` is omitted. |
| `WATCH_INTERVAL` | Fallback interval in seconds. |

## Output

Human output:

```text
balance 1.234500 ETH at block 100 (initial)
balance 1.334500 ETH at block 101 (delta +0.100000 ETH)
```

JSON output:

```json
{"address":"0xabc","wei":"1234500000000000000","eth":"1.234500","block":100,"deltaWei":"0","deltaEth":"0.000000"}
```

The client calls `eth_getBalance` and `eth_blockNumber`. A stub RPC endpoint must answer both methods. The first reading has a zero delta. A delta compares the current reading with the previous successful poll.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Completed successfully. |
| `1` | RPC or network failure. |
| `2` | Invalid arguments. |

## Tests

```sh
node --experimental-strip-types --test tests/*.test.ts
```
