# SolPulse: Solana DEX Regime & Liquidity Backtester

[![Data powered by CoinGecko](https://img.shields.io/badge/Data%20powered%20by-CoinGecko%20API-1f5eff?style=flat-square)](https://www.coingecko.com/en/api)
[![Solana Mainnet RPC](https://img.shields.io/badge/Solana-Mainnet%20Binary%20Vaults-1e2433?style=flat-square)](https://solana.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-4b5563?style=flat-square)](./LICENSE)

**SolPulse** is a zero-backend, client-side quantitative strategy backtester and execution simulator for Solana traders, liquidity providers, and DAO treasuries. Built from scratch in December 2026 for the **CoinGecko x Superteam Long Tail Hackathon (Track: Trading & Financial Markets)**.

Naive backtesters assume zero slippage, mid-price fills, and static volatility—producing paper returns that vanish on DEX execution. **SolPulse** evaluates every signal strictly on bar `t` close and executes at bar `t+1` open net of:
1. **DEX LP pool fees** (parsed per pool across Meteora DLMM, Orca Whirlpool, Raydium CLMM/AMM/CPMM, and PumpSwap),
2. **Real on-chain SPL vault liquidity depth & price impact** (binary-decoded directly from Solana Mainnet pool accounts), and
3. **Live Solana Mainnet compute-unit priority & base transaction fees** (`getRecentPrioritizationFees`).

---

## Live Screenshots

### 1. Regime-Adaptive Backtest & Net-vs-Gross Friction Curve (`JUP`)
![JUP Regime-Adaptive Backtest](https://solpulse-pi.vercel.app/screenshots/hero_regime_backtest.png)

### 2. Whale Order Slippage Stress & Multi-Venue Solana Pool Ranking (`SOL`, `$50,000` Order)
![SOL Liquidity & Slippage Stress](https://solpulse-pi.vercel.app/screenshots/sol_slippage_stress.png)

### 3. Live Solana Mainnet Wallet Position Sizer & Exportable JSON Audit Receipt
![Solana Wallet Position Sizer & Receipt](https://solpulse-pi.vercel.app/screenshots/wallet_sizer_and_receipt.png)

---

## How Coingecko API is used

CoinGecko data drives every market series, DEX venue comparison, and regime classification inside **SolPulse**:

1. **Historical OHLC Candles (`/api/v3/coins/{id}/ohlc` & Spot Reference `/api/v3/simple/price`)**:
   - Pulls 14-day, 30-day, and 90-day USD OHLC bars for major Solana assets (`SOL`, `JUP`, `RAY`, `JitoSOL`, `BONK`) and live `SOL/USD` gas conversion rates.
   - Powers rolling annualized realized volatility (`sigma_ann`), Kaufman Efficiency Ratio (`ER`), 4-state market regime classification (`Calm Trend`, `Volatile Breakout`, `Mean-Reverting Range`, `High-Vol Chop`), and zero-lookahead `t+1` open backtesting.
2. **CoinGecko Onchain / GeckoTerminal Solana Pool Discovery & Pool OHLCV (`/api/v2/networks/solana/tokens/{mint}/pools` & `/pools/{address}/ohlcv/{timeframe}`)**:
   - Discovers active Solana DEX liquidity pools for **any arbitrary SPL token mint** pasted by the user (including long-tail tokens without centralized exchange listings).
   - Ranks pools descending by 24h USD volume (tie-breaking on pool USD reserve) so execution always defaults to the deepest real venue while letting traders click any competing pool row (`Meteora`, `Orca`, `Raydium`) to compare net Sharpe and slippage drag side by side.
3. **Zero-Key Out-of-the-Box + Optional Analyst/Demo Key Support**:
   - Works immediately with zero configuration via CoinGecko public and Onchain endpoints, and supports pasting a complimentary Long Tail **CoinGecko Analyst or Demo API key** in the runtime **API settings** bar (`x-cg-pro-api-key` / `x-cg-demo-api-key` kept strictly in browser session memory—never committed to git).
   - Attributes CoinGecko prominently in the top navigation badge and footer in compliance with the [CoinGecko Attribution Guide](https://brand.coingecko.com/resources/attribution-guide).

---

## How Solana is used

**SolPulse** performs live, verifiable Solana Mainnet on-chain reads and client-side cryptographic derivation directly from the browser against `https://solana-rpc.publicnode.com` (or any custom RPC):

1. **Binary DEX Pool Account Decoding & On-Chain SPL Vault Verification (`getMultipleAccounts`)**:
   - Reads the raw binary account data of the selected Solana DEX pool and decodes the exact byte offsets for **Meteora DLMM** (`LBUZKh...`), **Orca Whirlpool** (`whirLb...`), **Raydium CLMM** (`CAMMCz...`), **Raydium AMM v4** (`675kPX...`), **Raydium CPMM** (`CPMMoo...`), and **PumpSwap** (`pAMMBa...`), plus universal mint-adjacent pubkey discovery.
   - Queries the decoded SPL base and quote vault token accounts on-chain (`jsonParsed`) to verify real-time physical token reserves and compute realistic order-size price impact curves (`$1K` to `$250K`).
2. **SPL Mint Supply & Authority Risk Telemetry**:
   - Verifies live on-chain `supply`, `decimals`, `mintAuthority`, and `freezeAuthority` for every inspected token mint alongside strategy risk metrics.
3. **Live Slot & Compute-Unit Priority Fee Modeling (`getSlot`, `getRecentPrioritizationFees`)**:
   - Samples live Mainnet `p75` microLamport priority fees on the specific DEX pool account to model realistic swap execution gas (`5,000` base lamports + `180,000 CU * p75` priority fee).
4. **Client-Side Ed25519 PDA Associated Token Account (`ATA`) Wallet Sizer & Paper Swap**:
   - Connects to injected Solana wallets (`Phantom` / `Solflare`) or inspects any pasted Mainnet address by deriving `USDC` and target-mint SPL Associated Token Accounts in pure browser JavaScript (BigInt modulo `2^255 - 19` Ed25519 off-curve check + WebCrypto `SHA-256`, zero external SDK bloat).
   - Sizes volatility-targeted (`2%` portfolio risk budget) and pool-depth-capped (`8%` of verified vault TVL) paper-trade allocations, exporting full JSON and CSV execution receipts.

---

## Quickstart (Zero Backend, Zero Keys Required)

1. Clone the repository and review `.env.example` (no secrets required):
   ```bash
   cp .env.example .env
   ```
2. Serve the static directory over any local HTTP server:
   ```bash
   python -m http.server 8092
   ```
3. Open `http://localhost:8092` in your browser.
4. *(Optional)* Click **API settings** in the top bar to supply a CoinGecko Analyst or Demo API key or custom Solana RPC URL at runtime.

## Running Automated Unit & Live Integration Tests

Requires Python 3.10+ and Node.js 18+:

```bash
python -m unittest discover -s tests -v
```

The test suite executes deterministic quantitative checks against `app.js` (zero-lookahead fills, monotonic slippage drag, singular/plural pool age formatting, volume-ranked pool sorting, Ed25519 PDA ATA derivation) plus live network integration checks against CoinGecko REST, GeckoTerminal Solana pools, and Solana Mainnet RPC binary vault decoding.

## License

Released under the [MIT License](./LICENSE).
