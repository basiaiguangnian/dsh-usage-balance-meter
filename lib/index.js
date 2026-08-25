/**
 * dsh-usage-balance-meter — host plugin.
 *
 * Registers the client-visible `usageBalance` session projection (per-model
 * token buckets folded from provider usage, split into peak/off-peak windows
 * by message timestamp, priced against the official price table with user
 * overrides) and a host-side balance/usage service. The data source is
 * configurable: official `/user/balance` (mode "balance", base URL defaults
 * to https://api.deepseek.com) or a third-party gateway's OpenAI-compatible
 * cumulative usage `/v1/dashboard/billing/usage` (mode "usage", base URL
 * configurable, e.g. https://ai.ideatech.info). The projection `view` embeds
 * the current cached snapshot, so the browser line shows balance/usage, cost,
 * tokens, and the peak/off-peak label from one value.
 *
 * Provider-aware presentation: the session's provider id (from the fold's
 * `request/header` state, falling back to the harness `agent-default-model`
 * route) is resolved against the harness `settings` service (`llm-pi-ai`
 * providers) into a display base URL and an official/third-party flag. The
 * dock shows the actual API address; official providers are billed with the
 * peak/off-peak table, third-party providers with the configured flat
 * `thirdPartyPrices` table (or token usage only when none is configured).
 *
 * Settings (7 items) are exposed through the standard settings namespace
 * `usage-balance-meter` (display toggles, per-model price overrides, refresh
 * interval, currency, balance mode, base URL, third-party flat prices) and
 * apply live via `installSettingsSection`.
 *
 * Compatible with @deepseek-ai/dsh@0.1.1-rc.2 — the projection API uses the
 * current `stateSchema` + `wire` form.
 *
 * @module dsh-usage-balance-meter
 */
import { z } from "zod";
import Schema from "@deepseek-ai/schemastery";
import { deepEqualJson, installSettingsSection, settingsNamespace } from "@deepseek-ai/dsh-settings";
import { BalanceService } from "./balance.js";
import { defaultProviderId, resolveProviderInfo, resolveThirdPartyPrice } from "./harness.js";
import {
  BUILTIN_PRICES,
  CNY_TO_USD,
  bucketsFrom,
  costOfBuckets,
  isPeak,
  mergePrices,
  resolvePrice,
  zeroBuckets
} from "./pricing.js";

/** Plugin id (also the settings namespace and the patch row id). */
export const name = "usage-balance-meter";
/** Host services the plugin needs. */
export const inject = ["sessionProjections", "credentials", "timer"];

// ---------------------------------------------------------------------------
// Schemas (zod, strict) — the projection's state and client view.
// ---------------------------------------------------------------------------

const bucketSchema = z.object({
  uncachedInputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cacheReadTokens: z.number().int().nonnegative(),
  cacheWriteTokens: z.number().int().nonnegative()
}).strict();

/** Per-model fold state: token buckets split by peak/off-peak window. */
const sideSchema = z.object({
  peak: bucketSchema,
  offPeak: bucketSchema
}).strict();

/** The projection state — bounded (O(#models)), plain JSON, cache-friendly. */
const usageBalanceStateSchema = z.object({
  /** Latest request envelope (provider/model) pricing subsequent usage. */
  header: z.object({
    provider: z.string(),
    model: z.string()
  }).strict().nullable(),
  /** Cumulative token buckets per model key, split by window. */
  byModel: z.record(sideSchema),
  /** Last usage sample for chunk→message replacement (same turn/step). */
  last: z.object({
    turn: z.number().int().nonnegative(),
    step: z.number().int().nonnegative(),
    modelKey: z.string(),
    buckets: bucketSchema,
    ts: z.number()
  }).strict().nullable()
}).strict();

const viewBucketSchema = z.object({
  uncachedInputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  cacheReadTokens: z.number().int().nonnegative(),
  cacheWriteTokens: z.number().int().nonnegative(),
  cost: z.number().nonnegative()
}).strict();

const viewPriceSchema = z.object({
  cacheReadPerM: z.number().nonnegative(),
  inputPerM: z.number().nonnegative(),
  outputPerM: z.number().nonnegative()
}).strict();

const balanceSchema = z.object({
  status: z.enum(["ok", "loading", "missing-key", "failed"]),
  total: z.number().nonnegative(),
  currency: z.string(),
  fetchedAt: z.number().nonnegative(),
  mode: z.enum(["balance", "usage"]),
  message: z.string().optional()
}).strict();

/** The client-visible value (validated before it leaves the host). */
const providerSchema = z.object({
  id: z.string(),
  baseURL: z.string().nullable(),
  official: z.boolean()
}).strict().nullable();

const usageBalanceViewSchema = z.object({
  currency: z.enum(["CNY", "USD"]),
  fxRate: z.number().positive(),
  totalCost: z.number().nonnegative(),
  byModel: z.record(viewBucketSchema),
  tokens: bucketSchema,
  peakState: z.object({
    peak: z.boolean(),
    atMs: z.number()
  }).strict(),
  prices: z.record(viewPriceSchema),
  balance: balanceSchema.nullable(),
  /** The API provider behind the session (null when unresolvable). */
  provider: providerSchema,
  /** How the dock should present session charges. */
  costMode: z.enum(["official", "third-party-priced", "third-party-usage"]),
  updatedAt: z.number().nonnegative()
}).strict();

// ---------------------------------------------------------------------------
// Pure fold helpers.
// ---------------------------------------------------------------------------

function addBuckets(left, right) {
  return {
    uncachedInputTokens: left.uncachedInputTokens + right.uncachedInputTokens,
    outputTokens: left.outputTokens + right.outputTokens,
    cacheReadTokens: left.cacheReadTokens + right.cacheReadTokens,
    cacheWriteTokens: left.cacheWriteTokens + right.cacheWriteTokens
  };
}

function subBuckets(left, right) {
  return {
    uncachedInputTokens: left.uncachedInputTokens - right.uncachedInputTokens,
    outputTokens: left.outputTokens - right.outputTokens,
    cacheReadTokens: left.cacheReadTokens - right.cacheReadTokens,
    cacheWriteTokens: left.cacheWriteTokens - right.cacheWriteTokens
  };
}

function bucketsEqual(left, right) {
  return left.uncachedInputTokens === right.uncachedInputTokens &&
    left.outputTokens === right.outputTokens &&
    left.cacheReadTokens === right.cacheReadTokens &&
    left.cacheWriteTokens === right.cacheWriteTokens;
}

function isZeroSide(side) {
  return side.uncachedInputTokens === 0 && side.outputTokens === 0 &&
    side.cacheReadTokens === 0 && side.cacheWriteTokens === 0;
}

/**
 * Fold one committed session event onto the usageBalance state. Only
 * `request/header`, `assistant/chunk(usage)` and `assistant/message(usage)`
 * change the state; anything else returns the same reference (zero downstream
 * work). Fully synchronous and side-effect free.
 * @param {object} state
 * @param {object} event - a committed session event.
 * @returns {object} the next state (same reference when the event is not ours).
 */
function applyUsageBalance(state, event) {
  let header = state.header;
  if (event.type === "request/header") {
    const config = event.data?.header?.config;
    if (config !== null && typeof config === "object" &&
      typeof config.provider === "string" && config.provider.length > 0 &&
      typeof config.model === "string" && config.model.length > 0) {
      const nextHeader = { provider: config.provider, model: config.model };
      if (state.header === null || state.header.provider !== nextHeader.provider || state.header.model !== nextHeader.model) {
        header = nextHeader;
      }
    }
  }

  let usage;
  let turn;
  let step;
  if (event.type === "assistant/chunk" && event.data?.chunk?.type === "usage") {
    turn = event.data.turn;
    step = event.data.step;
    usage = event.data.chunk.usage;
  } else if (event.type === "assistant/message" && event.data?.usage !== void 0) {
    turn = event.data.turn;
    step = event.data.step;
    usage = event.data.usage;
  }

  if (usage === void 0) {
    return header === state.header ? state : { ...state, header };
  }

  const buckets = bucketsFrom(usage);
  const modelKey = header === null ? "unknown" : `${header.provider}/${header.model}`;
  const previous = state.last !== null && state.last.turn === turn && state.last.step === step ? state.last : void 0;
  if (previous !== void 0 && previous.modelKey === modelKey && bucketsEqual(previous.buckets, buckets)) {
    return header === state.header ? state : { ...state, header };
  }

  const byModel = { ...state.byModel };
  if (previous !== void 0) {
    const prevEntry = byModel[previous.modelKey] ?? { peak: zeroBuckets(), offPeak: zeroBuckets() };
    const prevSide = isPeak(previous.ts) ? "peak" : "offPeak";
    byModel[previous.modelKey] = {
      ...prevEntry,
      [prevSide]: subBuckets(prevEntry[prevSide], previous.buckets)
    };
  }
  const curEntry = byModel[modelKey] ?? { peak: zeroBuckets(), offPeak: zeroBuckets() };
  const curSide = isPeak(event.time) ? "peak" : "offPeak";
  byModel[modelKey] = {
    ...curEntry,
    [curSide]: addBuckets(curEntry[curSide], buckets)
  };
  for (const key of Object.keys(byModel)) {
    if (isZeroSide(byModel[key].peak) && isZeroSide(byModel[key].offPeak)) delete byModel[key];
  }

  return {
    header,
    byModel,
    last: { turn, step, modelKey, buckets, ts: event.time }
  };
}

// ---------------------------------------------------------------------------
// View computation.
// ---------------------------------------------------------------------------

/**
 * Compute the client value from the fold state plus the live environment
 * (effective prices, cached balance, currency, harness provider info). Cost is
 * recomputed here from the CURRENT prices on every emission, so price overrides
 * apply without refolding or bumping stateVersion. Synchronous by contract.
 *
 * Cost presentation follows the session's provider:
 * - official (or unresolvable): cost from the official table (peak/off-peak);
 * - third-party with configured flat prices: cost from the third-party table
 *   (flat — no peak halving), `costMode = "third-party-priced"`;
 * - third-party without configured prices: no invented cost, zeroed `totalCost`,
 *   `costMode = "third-party-usage"` so the client shows total token usage.
 * @param {object} state - the projection state.
 * @param {{getPrices: () => object, getBalance: () => object, resolveCurrency: () => 'CNY'|'USD', getThirdPartyPrices?: () => object, getProvider?: (id: string) => object|null, getDefaultProviderId?: () => string|null}} env
 * @returns {object} the client view.
 */
function viewUsageBalance(state, env) {
  const currency = env.resolveCurrency();
  const fx = currency === "USD" ? CNY_TO_USD : 1;
  const providerId = state.header?.provider ?? env.getDefaultProviderId?.() ?? null;
  const provider = providerId !== null ? env.getProvider?.(providerId) ?? null : null;
  const thirdParty = provider !== null && !provider.official;

  const tokens = zeroBuckets();
  const byModel = {};
  const viewPrices = { ...env.getPrices() };
  let totalCost = 0;

  if (thirdParty) {
    // Third-party: only user-configured flat prices count; unconfigured models
    // contribute tokens but no cost (the client shows usage instead).
    const tpPrices = env.getThirdPartyPrices?.() ?? {};
    let pricedAny = false;
    for (const [modelKey, side] of Object.entries(state.byModel)) {
      const price = resolveThirdPartyPrice(tpPrices, modelKey);
      const bucket = {
        uncachedInputTokens: side.peak.uncachedInputTokens + side.offPeak.uncachedInputTokens,
        outputTokens: side.peak.outputTokens + side.offPeak.outputTokens,
        cacheReadTokens: side.peak.cacheReadTokens + side.offPeak.cacheReadTokens,
        cacheWriteTokens: side.peak.cacheWriteTokens + side.offPeak.cacheWriteTokens
      };
      if (price !== null) {
        pricedAny = true;
        bucket.cost = (costOfBuckets(side.peak, price, true) + costOfBuckets(side.offPeak, price, true)) * fx;
        totalCost += bucket.cost;
      } else {
        bucket.cost = 0;
      }
      byModel[modelKey] = bucket;
      tokens.uncachedInputTokens += bucket.uncachedInputTokens;
      tokens.outputTokens += bucket.outputTokens;
      tokens.cacheReadTokens += bucket.cacheReadTokens;
      tokens.cacheWriteTokens += bucket.cacheWriteTokens;
    }
    return {
      currency,
      fxRate: fx,
      totalCost,
      byModel,
      tokens,
      peakState: { peak: isPeak(Date.now()), atMs: Date.now() },
      prices: viewPrices,
      balance: env.getBalance() ?? null,
      provider,
      costMode: pricedAny ? "third-party-priced" : "third-party-usage",
      updatedAt: Date.now()
    };
  }

  const prices = env.getPrices();
  for (const [modelKey, side] of Object.entries(state.byModel)) {
    const price = resolvePrice(prices, modelKey);
    if (viewPrices[modelKey] === void 0) viewPrices[modelKey] = price;
    const cost = (costOfBuckets(side.peak, price, true) + costOfBuckets(side.offPeak, price, false)) * fx;
    const bucket = {
      uncachedInputTokens: side.peak.uncachedInputTokens + side.offPeak.uncachedInputTokens,
      outputTokens: side.peak.outputTokens + side.offPeak.outputTokens,
      cacheReadTokens: side.peak.cacheReadTokens + side.offPeak.cacheReadTokens,
      cacheWriteTokens: side.peak.cacheWriteTokens + side.offPeak.cacheWriteTokens,
      cost
    };
    byModel[modelKey] = bucket;
    tokens.uncachedInputTokens += bucket.uncachedInputTokens;
    tokens.outputTokens += bucket.outputTokens;
    tokens.cacheReadTokens += bucket.cacheReadTokens;
    tokens.cacheWriteTokens += bucket.cacheWriteTokens;
    totalCost += cost;
  }

  return {
    currency,
    fxRate: fx,
    totalCost,
    byModel,
    tokens,
    peakState: { peak: isPeak(Date.now()), atMs: Date.now() },
    prices: viewPrices,
    balance: env.getBalance() ?? null,
    provider,
    costMode: "official",
    updatedAt: Date.now()
  };
}

/**
 * Build the usageBalance projection unit.
 * @param {{getPrices: () => object, getBalance: () => object, resolveCurrency: () => 'CNY'|'USD'}} env
 * @returns {import('@deepseek-ai/dsh-session-projection').ProjectionDefinition}
 */
export function createUsageBalanceProjection(env) {
  return {
    key: "usageBalance",
    stateVersion: 1,
    stateSchema: usageBalanceStateSchema,
    init: () => ({
      header: null,
      byModel: {},
      last: null
    }),
    apply: applyUsageBalance,
    wire: {
      viewSchema: usageBalanceViewSchema,
      view: (state) => viewUsageBalance(state, env)
    }
  };
}

// ---------------------------------------------------------------------------
// Config + settings wiring.
// ---------------------------------------------------------------------------

/** Plugin config schema (schemastery; also the settings namespace schema). */
export const Config = Schema.object({
  showBalance: Schema.boolean().default(true),
  showCost: Schema.boolean().default(true),
  showPeak: Schema.boolean().default(true),
  refreshInterval: Schema.number().default(60),
  currency: Schema.string().default("auto"),
  balanceMode: Schema.string().default("balance"),
  balanceBaseUrl: Schema.string().default(""),
  priceOverrides: Schema.dict(Schema.object({
    cacheReadPerM: Schema.number(),
    inputPerM: Schema.number(),
    outputPerM: Schema.number()
  })).default({}),
  thirdPartyPrices: Schema.dict(Schema.object({
    cacheReadPerM: Schema.number(),
    inputPerM: Schema.number(),
    outputPerM: Schema.number()
  })).default({})
});

/** Normalize a raw config / settings section into the effective values. */
export function normalizeConfig(raw) {
  const value = raw ?? {};
  return {
    showBalance: value.showBalance !== false,
    showCost: value.showCost !== false,
    showPeak: value.showPeak !== false,
    refreshInterval: Number.isFinite(value.refreshInterval) && value.refreshInterval >= 10 ? Math.floor(value.refreshInterval) : 60,
    currency: value.currency === "USD" ? "USD" : value.currency === "CNY" ? "CNY" : "auto",
    balanceMode: value.balanceMode === "usage" ? "usage" : "balance",
    balanceBaseUrl: typeof value.balanceBaseUrl === "string" ? value.balanceBaseUrl.trim().replace(/\/+$/, "") : "",
    priceOverrides: value.priceOverrides !== null && typeof value.priceOverrides === "object" ? value.priceOverrides : {},
    thirdPartyPrices: value.thirdPartyPrices !== null && typeof value.thirdPartyPrices === "object" ? value.thirdPartyPrices : {}
  };
}

/**
 * Host plugin body: register the projection and the balance service, and wire
 * the settings namespace for live updates.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {object} config - composition entry config.
 */
export function apply(ctx, config) {
  let current = () => config;
  let effective = normalizeConfig(config);
  const settings = ctx.get("settings");

  const balance = new BalanceService(
    ctx,
    () => effective.refreshInterval * 1000,
    () => ({ mode: effective.balanceMode, baseUrl: effective.balanceBaseUrl })
  );
  const env = {
    getPrices: () => mergePrices(effective.priceOverrides),
    getBalance: () => balance.snapshot(),
    resolveCurrency: () => effective.currency === "USD" ? "USD" : "CNY",
    getThirdPartyPrices: () => effective.thirdPartyPrices,
    getProvider: (providerId) => resolveProviderInfo(settings, providerId),
    getDefaultProviderId: () => defaultProviderId(settings)
  };

  installSettingsSection(ctx, settingsNamespace(name), Config, config, {
    setSource: (source) => {
      current = source;
    },
    onChange: () => {
      const next = normalizeConfig(current());
      if (deepEqualJson(next, effective)) return;
      effective = next;
      balance.restartTimer();
    }
  });

  ctx.sessionProjections.register(createUsageBalanceProjection(env));
  balance.start();

  // Stop the balance timer with the plugin fiber (the ctx.interval disposer is
  // fiber-bound too; this is belt-and-braces for the in-flight refresh).
  ctx.effect(() => () => {
    balance.dispose();
  }, "usage-balance-meter: balance service teardown");
}
