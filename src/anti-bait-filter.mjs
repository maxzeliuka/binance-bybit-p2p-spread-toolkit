/**
 * Anti-Bait Micro-Ad Orderbook Filter & Safe Target Quote Computation
 * for Binance P2P & Bybit P2P desks.
 */

export const DEFAULT_ANTI_BAIT_CONFIG = {
  minAvailableUsdt: 250,
  minCompletionRatePct: 95,
  tickDecimals: 2,
};

/**
 * Filter out micro-limit / low-completion bait ads before benchmarking top-of-book.
 */
export function filterQualifiedCompetitors(
  ads,
  {
    minAvailableUsdt = DEFAULT_ANTI_BAIT_CONFIG.minAvailableUsdt,
    minCompletionRatePct = DEFAULT_ANTI_BAIT_CONFIG.minCompletionRatePct,
  } = {}
) {
  if (!Array.isArray(ads)) {
    throw new TypeError("ads must be an array");
  }

  return ads.filter((ad) => {
    const capUsdt = Number(ad.maxOrderUsdt ?? ad.availableUsdt ?? 0);
    const availableUsdt = Number(ad.availableUsdt ?? 0);
    const completionPct = Number(ad.completionRatePct ?? 0);
    const price = Number(ad.price ?? 0);

    if (!Number.isFinite(price) || price <= 0) return false;
    if (availableUsdt < minAvailableUsdt || capUsdt < minAvailableUsdt) return false;
    if (completionPct < minCompletionRatePct) return false;
    return true;
  });
}

/**
 * Clamp a quote price to native exchange decimal tick increments.
 */
export function clampToTick(price, tickDecimals = DEFAULT_ANTI_BAIT_CONFIG.tickDecimals, mode = "floor") {
  const factor = 10 ** tickDecimals;
  if (mode === "ceil") return Math.ceil(price * factor) / factor;
  if (mode === "round") return Math.round(price * factor) / factor;
  return Math.floor(price * factor) / factor;
}

/**
 * Compute target SELL quote clamped above hard floor against qualified orderbook competitors.
 */
export function pickSafeSellTargetPrice({
  competitors,
  floorPrice,
  undercutStep,
  tickDecimals = DEFAULT_ANTI_BAIT_CONFIG.tickDecimals,
  filterConfig,
}) {
  const qualified = filterQualifiedCompetitors(competitors, filterConfig).sort((a, b) => a.price - b.price);
  const clampedFloor = clampToTick(floorPrice, tickDecimals, "ceil");

  if (qualified.length === 0) {
    return {
      targetPrice: clampedFloor,
      qualifiedCount: 0,
      rejectedCount: competitors.length,
      clampedToFloor: true,
    };
  }

  const bestCompetitor = qualified[0].price;
  const rawCandidate = bestCompetitor - undercutStep;
  const candidate = clampToTick(rawCandidate, tickDecimals, "floor");
  const clampedToFloor = candidate < clampedFloor;

  return {
    targetPrice: clampedToFloor ? clampedFloor : candidate,
    qualifiedCount: qualified.length,
    rejectedCount: competitors.length - qualified.length,
    clampedToFloor,
    benchmarkCompetitorPrice: bestCompetitor,
  };
}
