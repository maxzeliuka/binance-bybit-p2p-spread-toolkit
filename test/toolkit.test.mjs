import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeNetSpreadBps,
  hardFloorPrice,
  hysteresisShouldUpdate,
  isFeedStale,
} from "../src/spread-calculator.mjs";
import { filterQualifiedCompetitors, pickSafeSellTargetPrice } from "../src/anti-bait-filter.mjs";

describe("binance-bybit-p2p-spread-toolkit", () => {
  it("computes deterministic net spread bps and hard floor price", () => {
    const floor = hardFloorPrice({
      spotPrice: 1000,
      minNetSpreadBps: 45,
      exchangeFeeBps: 10,
      slippageBufferBps: 20,
      railRiskBps: 5,
      tickDecimals: 2,
    });
    assert.equal(floor, 1008);

    const spread = computeNetSpreadBps({
      spotPrice: 1000,
      grossPrice: floor,
      exchangeFeeBps: 10,
      slippageBufferBps: 20,
      railRiskBps: 5,
    });
    assert.equal(spread.grossSpreadBps, 80);
    assert.equal(spread.netSpreadBps, 45);
  });

  it("filters out micro-cap and low-completion bait ads and clamps safely above floor", () => {
    const orderbook = [
      { merchant: "bait1", price: 1001, availableUsdt: 50, maxOrderUsdt: 50, completionRatePct: 99 },
      { merchant: "bait2", price: 1002, availableUsdt: 500, maxOrderUsdt: 500, completionRatePct: 89 },
      { merchant: "real", price: 1012, availableUsdt: 1000, maxOrderUsdt: 1000, completionRatePct: 98.5 },
    ];
    const qualified = filterQualifiedCompetitors(orderbook);
    assert.equal(qualified.length, 1);
    assert.equal(qualified[0].merchant, "real");

    const decision = pickSafeSellTargetPrice({
      competitors: orderbook,
      floorPrice: 1008,
      undercutStep: 0.1,
      tickDecimals: 2,
    });
    assert.equal(decision.targetPrice, 1011.9);
    assert.equal(decision.clampedToFloor, false);

    const clamped = pickSafeSellTargetPrice({
      competitors: [{ merchant: "tight", price: 1005, availableUsdt: 1000, maxOrderUsdt: 1000, completionRatePct: 99 }],
      floorPrice: 1008,
      undercutStep: 0.1,
      tickDecimals: 2,
    });
    assert.equal(clamped.targetPrice, 1008);
    assert.equal(clamped.clampedToFloor, true);
  });

  it("enforces hysteresis deadband and stale feed circuit breaker", () => {
    assert.equal(hysteresisShouldUpdate({ currentPrice: 1000, candidatePrice: 1000.1 }), false);
    assert.equal(hysteresisShouldUpdate({ currentPrice: 1000, candidatePrice: 1000.5 }), true);
    assert.equal(isFeedStale(2999), false);
    assert.equal(isFeedStale(3001), true);
  });
});
