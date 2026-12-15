#!/usr/bin/env node
import process from "node:process";
import {
  computeNetSpreadBps,
  hardFloorPrice,
  hysteresisShouldUpdate,
  isFeedStale,
} from "./src/spread-calculator.mjs";
import { pickSafeSellTargetPrice } from "./src/anti-bait-filter.mjs";

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--demo") opts.demo = true;
    else if (a === "--help" || a === "-h") opts.help = true;
    else if (a.startsWith("--") && i + 1 < argv.length) {
      opts[a.slice(2)] = argv[++i];
    }
  }
  return opts;
}

function runDemo() {
  const spotPrice = 1580.0;
  const orderbook = [
    { merchant: "bait_tiny_cap", price: 1582.0, availableUsdt: 45, maxOrderUsdt: 45, completionRatePct: 88 },
    { merchant: "bait_low_comp", price: 1584.5, availableUsdt: 900, maxOrderUsdt: 900, completionRatePct: 91 },
    { merchant: "real_desk_a", price: 1595.4, availableUsdt: 1400, maxOrderUsdt: 1400, completionRatePct: 98.4 },
    { merchant: "real_desk_b", price: 1597.0, availableUsdt: 3200, maxOrderUsdt: 2500, completionRatePct: 99.1 },
  ];

  const floor = hardFloorPrice({
    spotPrice,
    minNetSpreadBps: 45,
    exchangeFeeBps: 10,
    slippageBufferBps: 20,
    railRiskBps: 10,
    tickDecimals: 2,
  });

  const decision = pickSafeSellTargetPrice({
    competitors: orderbook,
    floorPrice: floor,
    undercutStep: 0.1,
    tickDecimals: 2,
  });

  const spread = computeNetSpreadBps({
    spotPrice,
    grossPrice: decision.targetPrice,
    exchangeFeeBps: 10,
    slippageBufferBps: 20,
    railRiskBps: 10,
  });

  console.log(
    JSON.stringify(
      {
        mode: "demo",
        spotPrice,
        hardFloorPrice: floor,
        decision,
        spread,
        feedStaleAt1200ms: isFeedStale(1200),
        shouldUpdateFrom1595_2: hysteresisShouldUpdate({
          currentPrice: 1595.2,
          candidatePrice: decision.targetPrice,
        }),
      },
      null,
      2
    )
  );
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log(
    "Usage:\n  node cli.mjs --demo\n  node cli.mjs --spot <num> --gross-price <num> [--fee-bps 10] [--slippage-bps 20] [--rail-bps 0] [--min-net-bps 45]"
  );
  process.exit(0);
}

if (args.demo || (!args.spot && !args["gross-price"])) {
  runDemo();
  process.exit(0);
}

const spotPrice = Number(args.spot);
const grossPrice = Number(args["gross-price"]);
const exchangeFeeBps = Number(args["fee-bps"] ?? 0);
const slippageBufferBps = Number(args["slippage-bps"] ?? 20);
const railRiskBps = Number(args["rail-bps"] ?? 0);
const minNetSpreadBps = Number(args["min-net-bps"] ?? 45);

const spread = computeNetSpreadBps({
  spotPrice,
  grossPrice,
  exchangeFeeBps,
  slippageBufferBps,
  railRiskBps,
});

const floor = hardFloorPrice({
  spotPrice,
  minNetSpreadBps,
  exchangeFeeBps,
  slippageBufferBps,
  railRiskBps,
});

console.log(
  JSON.stringify(
    {
      spotPrice,
      grossPrice,
      hardFloorPrice: floor,
      ...spread,
      aboveFloor: grossPrice >= floor,
    },
    null,
    2
  )
);
