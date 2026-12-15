/**
 * Deterministic P2P Net Spread Waterfall, Hard Floor, Hysteresis Deadband,
 * and Stale Feed Circuit Breaker for Binance P2P & Bybit P2P merchants.
 */

export const DEFAULT_PRODUCTION_GUARDRAILS = {
  minNetSpreadBps: 45,
  slippageBufferBps: 20,
  hysteresisDeadbandBps: 3,
  maxFeedAgeMs: 3000,
};

/**
 * Compute gross and net spread in basis points (1 bps = 0.01%).
 * @param {object} params
 * @param {number} params.spotPrice Reference spot index price
 * @param {number} params.grossPrice Candidate or quoted P2P fiat price
 * @param {number} [params.exchangeFeeBps=0] Maker/taker P2P fee in bps
 * @param {number} [params.slippageBufferBps=20] Re-hedge slippage buffer in bps
 * @param {number} [params.railRiskBps=0] Payment-rail settlement / T+1 cost in bps
 */
export function computeNetSpreadBps({
  spotPrice,
  grossPrice,
  exchangeFeeBps = 0,
  slippageBufferBps = DEFAULT_PRODUCTION_GUARDRAILS.slippageBufferBps,
  railRiskBps = 0,
}) {
  if (!Number.isFinite(spotPrice) || spotPrice <= 0) {
    throw new RangeError("spotPrice must be a positive finite number");
  }
  if (!Number.isFinite(grossPrice) || grossPrice <= 0) {
    throw new RangeError("grossPrice must be a positive finite number");
  }

  const grossSpreadBps = ((grossPrice - spotPrice) / spotPrice) * 10_000;
  const netSpreadBps = grossSpreadBps - exchangeFeeBps - slippageBufferBps - railRiskBps;

  return {
    grossSpreadBps: Number(grossSpreadBps.toFixed(2)),
    netSpreadBps: Number(netSpreadBps.toFixed(2)),
  };
}

/**
 * Minimum safe sell price above spot that preserves target net spread after friction.
 */
export function hardFloorPrice({
  spotPrice,
  minNetSpreadBps = DEFAULT_PRODUCTION_GUARDRAILS.minNetSpreadBps,
  exchangeFeeBps = 0,
  slippageBufferBps = DEFAULT_PRODUCTION_GUARDRAILS.slippageBufferBps,
  railRiskBps = 0,
  tickDecimals = 2,
}) {
  if (!Number.isFinite(spotPrice) || spotPrice <= 0) {
    throw new RangeError("spotPrice must be a positive finite number");
  }
  const requiredGrossBps = minNetSpreadBps + exchangeFeeBps + slippageBufferBps + railRiskBps;
  const raw = spotPrice * (1 + requiredGrossBps / 10_000);
  const factor = 10 ** tickDecimals;
  return Math.ceil(raw * factor) / factor;
}

/**
 * Suppress redundant API price writes when orderbook noise sits inside hysteresis deadband.
 */
export function hysteresisShouldUpdate({
  currentPrice,
  candidatePrice,
  deadbandBps = DEFAULT_PRODUCTION_GUARDRAILS.hysteresisDeadbandBps,
}) {
  if (!Number.isFinite(currentPrice) || currentPrice <= 0) return true;
  if (!Number.isFinite(candidatePrice) || candidatePrice <= 0) return false;
  const diffBps = (Math.abs(candidatePrice - currentPrice) / currentPrice) * 10_000;
  return diffBps >= deadbandBps;
}

/**
 * Circuit breaker: true when spot reference feed latency exceeds safe threshold.
 */
export function isFeedStale(feedAgeMs, maxFeedAgeMs = DEFAULT_PRODUCTION_GUARDRAILS.maxFeedAgeMs) {
  if (!Number.isFinite(feedAgeMs) || feedAgeMs < 0) return true;
  return feedAgeMs > maxFeedAgeMs;
}
