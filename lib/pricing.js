/**
 * Official DeepSeek price table, peak/off-peak window rules, and cost math.
 *
 * The table is the official pricing snapshot (api-docs.deepseek.com,
 * fetched 2026-08-23) in CNY per 1M tokens. All prices below are PEAK
 * prices; the off-peak price is always exactly half of the peak price.
 *
 * Peak window (official): Beijing time, Monday–Friday, 09:00–12:00 and
 * 14:00–18:00. Everything else is off-peak.
 *
 * @module dsh-usage-balance-meter/pricing
 */

/** Approximate CNY→USD display rate (fixed; documented as an estimate). */
export const CNY_TO_USD = 0.14;

/**
 * Built-in official price table: peak prices in CNY per 1M tokens.
 * - cacheReadPerM: input with cache hit (缓存命中输入)
 * - inputPerM: input without cache hit (未命中输入)
 * - outputPerM: output (输出)
 * Off-peak is half of every value.
 */
export const BUILTIN_PRICES = Object.freeze({
  "deepseek-v4-flash": Object.freeze({
    cacheReadPerM: 0.1,
    inputPerM: 3.0,
    outputPerM: 9.0
  }),
  "deepseek-v4-pro": Object.freeze({
    cacheReadPerM: 0.3,
    inputPerM: 9.0,
    outputPerM: 27.0
  }),
  "deepseek-v4-flash-vision-exp": Object.freeze({
    cacheReadPerM: 0.1,
    inputPerM: 3.0,
    outputPerM: 9.0
  })
});

/** The known model keys in the built-in table (also the settings-page rows). */
export const BUILTIN_MODEL_KEYS = Object.freeze(Object.keys(BUILTIN_PRICES));

/** A zeroed usage bucket (token counts). */
export function zeroBuckets() {
  return {
    uncachedInputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0
  };
}

/** Normalize provider usage into our four disjoint buckets. */
export function bucketsFrom(usage) {
  return {
    uncachedInputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    cacheReadTokens: usage.cacheReadTokens ?? 0,
    cacheWriteTokens: usage.cacheWriteTokens ?? 0
  };
}

/**
 * Whether `ts` (Unix epoch ms) falls inside the official peak window,
 * evaluated in Beijing time (UTC+8).
 * @param {number} ts - Unix epoch milliseconds.
 * @returns {boolean} true when peak.
 */
export function isPeak(ts) {
  const beijing = new Date(ts + 8 * 3600 * 1000);
  const day = beijing.getUTCDay(); // 0 = Sunday
  if (day === 0 || day === 6) return false;
  const hour = beijing.getUTCHours();
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18);
}

/**
 * Cost of one usage bucket under one price entry, in CNY.
 * cost = Σ(bucket × price) / 1e6, with the price halved when off-peak.
 * Cache-write tokens are billed at 0 (the official table has no cache-write
 * column), but they still count in the token statistics.
 * @param {ReturnType<typeof zeroBuckets>} buckets - usage buckets.
 * @param {{cacheReadPerM: number, inputPerM: number, outputPerM: number}} price - peak price entry in CNY per 1M tokens.
 * @param {boolean} peak - whether the message fell in the peak window.
 * @returns {number} cost in CNY.
 */
export function costOfBuckets(buckets, price, peak) {
  const factor = peak ? 1 : 0.5;
  const perM = factor / 1e6;
  return (
    buckets.uncachedInputTokens * price.inputPerM +
    buckets.cacheReadTokens * price.cacheReadPerM +
    buckets.outputTokens * price.outputPerM +
    buckets.cacheWriteTokens * 0
  ) * perM;
}

/**
 * Resolve the effective price entry for a model key. `modelKey` is either
 * `"provider/model"` or a bare model id; lookup tries the exact key, then the
 * bare model id, then the built-in table. Falls back to the flash entry when
 * nothing matches (unknown models are priced at the cheapest tier and are
 * visible in the view's `prices` so the client can flag them).
 * @param {Record<string, {cacheReadPerM: number, inputPerM: number, outputPerM: number}>} prices - effective table (overrides merged).
 * @param {string} modelKey - `provider/model` or bare model id.
 * @returns {{cacheReadPerM: number, inputPerM: number, outputPerM: number}}
 */
export function resolvePrice(prices, modelKey) {
  const bare = typeof modelKey === "string" && modelKey.includes("/") ? modelKey.slice(modelKey.indexOf("/") + 1) : modelKey;
  const exact = prices[modelKey];
  if (exact !== void 0) return exact;
  const bareEntry = prices[bare];
  if (bareEntry !== void 0) return bareEntry;
  const builtin = BUILTIN_PRICES[bare] ?? BUILTIN_PRICES["deepseek-v4-flash"];
  return builtin;
}

/**
 * Merge user price overrides over the built-in table. Only fields present in
 * the override are replaced; a model not present in the override keeps its
 * built-in entry. Overrides carry PEAK prices (off-peak stays automatic).
 * @param {Record<string, Partial<{cacheReadPerM: number, inputPerM: number, outputPerM: number}>>} overrides
 * @returns {Record<string, {cacheReadPerM: number, inputPerM: number, outputPerM: number}>} effective table
 */
export function mergePrices(overrides) {
  const merged = {};
  for (const [model, price] of Object.entries(BUILTIN_PRICES)) {
    const override = overrides?.[model];
    merged[model] = {
      cacheReadPerM: Number.isFinite(override?.cacheReadPerM) ? override.cacheReadPerM : price.cacheReadPerM,
      inputPerM: Number.isFinite(override?.inputPerM) ? override.inputPerM : price.inputPerM,
      outputPerM: Number.isFinite(override?.outputPerM) ? override.outputPerM : price.outputPerM
    };
  }
  // Also honor overrides for models outside the built-in table.
  for (const [model, price] of Object.entries(overrides ?? {})) {
    if (merged[model] !== void 0) continue;
    if (typeof price !== "object" || price === null) continue;
    merged[model] = {
      cacheReadPerM: Number.isFinite(price.cacheReadPerM) ? price.cacheReadPerM : BUILTIN_PRICES["deepseek-v4-flash"].cacheReadPerM,
      inputPerM: Number.isFinite(price.inputPerM) ? price.inputPerM : BUILTIN_PRICES["deepseek-v4-flash"].inputPerM,
      outputPerM: Number.isFinite(price.outputPerM) ? price.outputPerM : BUILTIN_PRICES["deepseek-v4-flash"].outputPerM
    };
  }
  return merged;
}
