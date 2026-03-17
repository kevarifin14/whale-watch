# WhaleWatch

Monitor top holders of any Solana token and track their wallet activity to spot smart money moves.

Built on the [MoonPay CLI](https://www.moonpay.com/) (`mp`) with zero npm dependencies.

## Setup

Requires the MoonPay CLI (`mp`) to be installed and authenticated.

```bash
cd whale-watch
node index.js          # show usage
```

## Commands

### Track a token

Find a token, display top holders ranked by profitability, and show recent activity for smart money wallets.

```bash
node index.js track SOL
node index.js track BONK
node index.js track EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
```

Output includes:
- Token details (name, price, market cap)
- Top 15 holders with % held, PnL, and last activity
- "SMART MONEY" flag on wallets with high PnL (>$1k) or large holdings (>2%)
- Recent activity for the top 3 smart money wallets

### Deep dive on a wallet

```bash
node index.js whale 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU
```

Shows recent swaps, transfers, and all tokens the wallet has interacted with.

### Watch mode

Poll every 60 seconds and get alerts when a top holder makes a new move.

```bash
node index.js --watch BONK
node index.js --watch BONK 30     # custom interval (seconds)
```

Press `Ctrl+C` to stop.

## How it works

WhaleWatch calls four MoonPay CLI commands under the hood:

| Command | Purpose |
|---------|---------|
| `mp token search` | Find tokens by name or symbol |
| `mp token retrieve` | Get token details (price, market cap) |
| `mp token holder list` | Get top holders ranked by profitability |
| `mp wallet activity list` | Get recent wallet activity (swaps, transfers) |

All commands use `--chain solana --json` and are executed via `execSync`.

## Smart Money Detection

A wallet is flagged as "smart money" if:
- Realized PnL exceeds $1,000, OR
- It holds more than 2% of the token supply

## Tech

- **Runtime:** Node.js (no dependencies)
- **CLI backend:** MoonPay CLI (`mp`)
- **Chain:** Solana
- **Output:** ANSI-colored terminal output
