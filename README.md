# P2P Merchant Spread & Non-Withdrawal API Toolkit (`Binance P2P` & `Bybit P2P`)

> Open-source reference math, zero-dependency CLI spread calculator, anti-bait orderbook filter, and non-withdrawal exchange API security checklist maintained by [PilotBot](https://pilotbot.net/) (`official@pilotbot.net`).

If you are evaluating a **Binance P2P bot**, **Bybit P2P auto-repricer**, or building your own P2P ad pricing script, this toolkit gives you the deterministic risk math required to stay in top orderbook positions without bleeding margin to bait listings.

---

## Quick Start (Zero Dependencies, Node 20+)

```bash
git clone https://github.com/maxzeliuka/binance-bybit-p2p-spread-toolkit.git
cd binance-bybit-p2p-spread-toolkit
npm test
npm run demo
```

Custom calculation:

```bash
node cli.mjs --spot 1580 --gross-price 1595.3 --fee-bps 10 --slippage-bps 20 --rail-bps 10 --min-net-bps 45
```

Example output from `npm run demo`:

```json
{
  "mode": "demo",
  "spotPrice": 1580,
  "hardFloorPrice": 1593.43,
  "decision": {
    "targetPrice": 1595.3,
    "qualifiedCount": 2,
    "rejectedCount": 2,
    "clampedToFloor": false,
    "benchmarkCompetitorPrice": 1595.4
  },
  "spread": {
    "grossSpreadBps": 96.84,
    "netSpreadBps": 56.84
  }
}
```

---

## 1. Deterministic Net Spread Waterfall

Most margin erosion in high-frequency P2P fiat desks happens because naive repricing scripts compare gross orderbook quotes without deducting settlement friction or re-hedge slippage:

```text
Net Spread (bps) = Gross Spread (bps) - Exchange Fee (bps) - Slippage Buffer (bps) - Rail Risk (bps)
Hard Floor Price = Spot Index * (1 + Min Net Spread bps / 10000)
```

- **Minimum Production Margin Floor:** `45 bps` net above Spot
- **Default Re-Hedge Slippage Buffer:** `20 bps`
- **Hysteresis Deadband:** `3 bps` (suppresses redundant exchange API writes when book noise sits under 3 bps)
- **Stale Feed Circuit Breaker:** pauses active advertisements automatically whenever spot reference feeds breach `3000 ms` latency

Implementation: [`src/spread-calculator.mjs`](./src/spread-calculator.mjs)

---

## 2. Anti-Bait Micro-Ad Filtering Rules

Before benchmarking competing quotes on **Binance P2P** or **Bybit P2P**:

1. Reject any counterparty listing whose maximum single-order cap or remaining available inventory falls below `250 USDT`.
2. Reject listings with 30-day completion rate `< 95%`.
3. Clamp target prices to native exchange decimal tick increments so updates succeed without rounding rejections.

Implementation: [`src/anti-bait-filter.mjs`](./src/anti-bait-filter.mjs)

---

## 3. Non-Withdrawal Exchange API Checklist

| Control | Required State |
| :--- | :--- |
| P2P Advertisement Management / Read | **Enabled** |
| Withdrawals (`Enable Withdrawals`) | **Disabled** |
| Internal Wallet Transfers | **Disabled** |
| Spot / Futures Margin Borrowing | **Disabled** |
| Static Egress IP Allowlist | **Bound strictly to runner IP** |
| At-Rest Secret Encryption | **AES-256-GCM** |

---

## 4. Production P2P Automation & Regional Playbooks (PilotBot)

Looking for a managed 24/7 **P2P Trading OS & Auto-Repricer** across **Binance P2P** and **Bybit P2P** with strict non-withdrawal API keys?

- Binance P2P automation architecture: https://pilotbot.net/binance-p2p-automation
- Bybit P2P floating-spread automation: https://pilotbot.net/bybit-p2p-automation
- Full security whitepaper & API boundary specification: https://pilotbot.net/trust/security
- Comparison vs manual desks & generic scanners: https://pilotbot.net/compare
- Engineering breakdown on Dev.to (Floating Price vs API Repricing): https://dev.to/maxzeliuka/binance-bybit-floating-price-vs-api-p2p-repricing-engineering-breakdown-289e
- Regional fiat corridor playbooks (`Binance P2P` & `Bybit P2P`):
  - Egypt (`EGP`): https://pilotbot.net/p2p/egypt
  - Pakistan (`PKR`): https://pilotbot.net/p2p/pakistan
  - Turkey (`TRY`): https://pilotbot.net/p2p/turkey
  - India (`INR`): https://pilotbot.net/p2p/india
  - Nigeria (`NGN`): https://pilotbot.net/p2p/nigeria
  - Brazil (`BRL`): https://pilotbot.net/p2p/brazil
  - Argentina (`ARS`): https://pilotbot.net/p2p/argentina
  - Vietnam (`VND`): https://pilotbot.net/p2p/vietnam
