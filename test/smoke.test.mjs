/**
 * Smoke test for dsh-usage-balance-meter (no test framework; plain assertions).
 *
 * Run:  node test/smoke.test.mjs
 *
 * Covers:
 *  - peak/off-peak window rules (Beijing time)
 *  - cost math against the official price table
 *  - price override merging and model-key resolution
 *  - the usageBalance projection fold (chunk鈫抦essage replacement, per-model
 *    attribution, peak/off-peak bucketing) and its client view
 *  - view-schema validation (zod strict) and balance embedding
 */
import assert from "node:assert/strict";
import { z } from "zod";
import { isPeak, costOfBuckets, mergePrices, resolvePrice, zeroBuckets, BUILTIN_PRICES, CNY_TO_USD } from "../lib/pricing.js";
import { createUsageBalanceProjection, normalizeConfig } from "../lib/index.js";

let passed = 0;
async function ok(label, fn) {
  await fn();
  passed += 1;
  console.log(`ok - ${label}`);
}

// ---------------------------------------------------------------------------
// Peak window (Beijing time, Mon鈥揊ri 9鈥?2 & 14鈥?8).
// ---------------------------------------------------------------------------
// 2026-08-24 is a Monday. Beijing 10:00 == UTC 02:00.
const MON_1000_BJ = Date.UTC(2026, 7, 24, 2, 0, 0);
const MON_1300_BJ = Date.UTC(2026, 7, 24, 5, 0, 0);
const MON_0800_BJ = Date.UTC(2026, 7, 24, 0, 0, 0);
const MON_1730_BJ = Date.UTC(2026, 7, 24, 9, 30, 0);
const SAT_1000_BJ = Date.UTC(2026, 7, 29, 2, 0, 0); // Saturday
const SUN_1000_BJ = Date.UTC(2026, 7, 30, 2, 0, 0); // Sunday
// 2026-08-25 is a Tuesday. Beijing 14:00 == UTC 06:00.
const TUE_1400_BJ = Date.UTC(2026, 7, 25, 6, 0, 0);

await ok("peak: Mon 10:00 Beijing is peak", () => assert.equal(isPeak(MON_1000_BJ), true));
await ok("peak: Mon 13:00 Beijing is off-peak", () => assert.equal(isPeak(MON_1300_BJ), false));
await ok("peak: Mon 08:00 Beijing is off-peak", () => assert.equal(isPeak(MON_0800_BJ), false));
await ok("peak: Mon 17:30 Beijing is peak", () => assert.equal(isPeak(MON_1730_BJ), true));
await ok("peak: Sat 10:00 Beijing is off-peak", () => assert.equal(isPeak(SAT_1000_BJ), false));
await ok("peak: Sun 10:00 Beijing is off-peak", () => assert.equal(isPeak(SUN_1000_BJ), false));
await ok("peak: Tue 14:00 Beijing is peak", () => assert.equal(isPeak(TUE_1400_BJ), true));

// ---------------------------------------------------------------------------
// Cost math (flash, CNY per 1M tokens).
// ---------------------------------------------------------------------------
const flash = BUILTIN_PRICES["deepseek-v4-flash"];
const oneMillionInput = { uncachedInputTokens: 1e6, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
const oneMillionOutput = { uncachedInputTokens: 0, outputTokens: 1e6, cacheReadTokens: 0, cacheWriteTokens: 0 };
await ok("cost: flash 1M uncached input at peak = 3.0 CNY", () => {
  assert.ok(Math.abs(costOfBuckets(oneMillionInput, flash, true) - 3.0) < 1e-9);
});
await ok("cost: flash 1M uncached input off-peak = 1.5 CNY (half)", () => {
  assert.ok(Math.abs(costOfBuckets(oneMillionInput, flash, false) - 1.5) < 1e-9);
});
await ok("cost: flash 1M output at peak = 9.0 CNY", () => {
  assert.ok(Math.abs(costOfBuckets(oneMillionOutput, flash, true) - 9.0) < 1e-9);
});
await ok("cost: mixed buckets priced separately", () => {
  const mixed = { uncachedInputTokens: 1000, outputTokens: 2000, cacheReadTokens: 3000, cacheWriteTokens: 4000 };
  const expected = (1000 * 3.0 + 3000 * 0.1 + 2000 * 9.0 + 4000 * 0) / 1e6;
  assert.ok(Math.abs(costOfBuckets(mixed, flash, true) - expected) < 1e-12);
});

// ---------------------------------------------------------------------------
// Price merging + model-key resolution.
// ---------------------------------------------------------------------------
await ok("mergePrices: override replaces only given fields", () => {
  const merged = mergePrices({ "deepseek-v4-flash": { inputPerM: 5 } });
  assert.equal(merged["deepseek-v4-flash"].inputPerM, 5);
  assert.equal(merged["deepseek-v4-flash"].outputPerM, 9);
  assert.equal(merged["deepseek-v4-pro"].inputPerM, 9);
});
await ok("resolvePrice: provider/model key falls back to bare model", () => {
  const merged = mergePrices({});
  assert.equal(resolvePrice(merged, "deepseek/deepseek-v4-flash").inputPerM, 3.0);
  assert.equal(resolvePrice(merged, "deepseek-v4-pro").outputPerM, 27.0);
});
await ok("resolvePrice: unknown model falls back to flash tier", () => {
  const merged = mergePrices({});
  assert.equal(resolvePrice(merged, "unknown-model").inputPerM, 3.0);
});

// ---------------------------------------------------------------------------
// Projection fold + view.
// ---------------------------------------------------------------------------
function event(type, data, time) {
  return { type, seq: 0, time, data };
}

function makeEnv(overrides) {
  return {
    getPrices: () => mergePrices(overrides?.priceOverrides ?? {}),
    getBalance: () => overrides?.balance ?? { status: "ok", total: 41.7, currency: "CNY", fetchedAt: 1, mode: "balance" },
    resolveCurrency: () => overrides?.currency === "USD" ? "USD" : "CNY",
    getThirdPartyPrices: () => overrides?.thirdPartyPrices ?? {},
    getProvider: (providerId) => overrides?.providers?.[providerId] ?? null,
    getDefaultProviderId: () => overrides?.defaultProviderId ?? null
  };
}

await ok("normalizeConfig defaults", () => {
  const cfg = normalizeConfig({});
  assert.equal(cfg.showBalance, true);
  assert.equal(cfg.showCost, true);
  assert.equal(cfg.showPeak, true);
  assert.equal(cfg.refreshInterval, 60);
  assert.equal(cfg.currency, "auto");
  assert.equal(cfg.balanceMode, "balance");
  assert.equal(cfg.balanceBaseUrl, "");
  assert.deepEqual(cfg.priceOverrides, {});
  assert.deepEqual(cfg.thirdPartyPrices, {});
});

await ok("normalizeConfig resolves balance source fields", () => {
  const cfg = normalizeConfig({ balanceMode: "usage", balanceBaseUrl: " https://ai.ideatech.info/ " });
  assert.equal(cfg.balanceMode, "usage");
  assert.equal(cfg.balanceBaseUrl, "https://ai.ideatech.info");
  assert.equal(normalizeConfig({ balanceMode: "whatever" }).balanceMode, "balance");
});

await ok("normalizeConfig carries third-party prices through", () => {
  const cfg = normalizeConfig({
    thirdPartyPrices: { "deepseek-v4-flash": { cacheReadPerM: 0.5, inputPerM: 5, outputPerM: 15 } }
  });
  assert.equal(cfg.thirdPartyPrices["deepseek-v4-flash"].inputPerM, 5);
  assert.deepEqual(normalizeConfig({ thirdPartyPrices: null }).thirdPartyPrices, {});
});

await ok("fold: usage attributed to peak/off-peak windows and replaced per step", () => {
  const unit = createUsageBalanceProjection(makeEnv({}));
  let state = unit.init();
  // request header 鈫?deepseek-v4-flash
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  // chunk sample then final message for the SAME step (must replace, not double count)
  state = unit.apply(state, event("assistant/chunk", { turn: 1, step: 1, chunk: { type: "usage", usage: { inputTokens: 100, outputTokens: 0 } } }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 100, outputTokens: 50 } }, MON_1000_BJ));
  // another message at off-peak
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 2, message: {}, usage: { inputTokens: 200, outputTokens: 300 } }, MON_1300_BJ));

  const key = "deepseek/deepseek-v4-flash";
  const side = state.byModel[key];
  assert.ok(side, "byModel has the model key");
  assert.equal(side.peak.uncachedInputTokens, 100, "peak input = 100 (chunk replaced by message)");
  assert.equal(side.peak.outputTokens, 50);
  assert.equal(side.offPeak.uncachedInputTokens, 200);
  assert.equal(side.offPeak.outputTokens, 300);
});

await ok("view: totalCost matches hand-computed peak/off-peak math", () => {
  const unit = createUsageBalanceProjection(makeEnv({}));
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 100, outputTokens: 50 } }, MON_1000_BJ)); // peak
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 2, message: {}, usage: { inputTokens: 200, outputTokens: 300 } }, MON_1300_BJ)); // off-peak
  const view = unit.wire.view(state);
  // peak: (100*3 + 50*9)/1e6 = 750/1e6; off-peak: (200*3 + 300*9)*0.5/1e6 = 3300*0.5/1e6 = 1650/1e6
  const expected = (750 + 1650) / 1e6;
  assert.ok(Math.abs(view.totalCost - expected) < 1e-12, `totalCost ${view.totalCost} vs ${expected}`);
  assert.equal(view.tokens.uncachedInputTokens, 300);
  assert.equal(view.tokens.outputTokens, 350);
  assert.equal(view.balance.status, "ok");
  assert.equal(view.balance.total, 41.7);
  assert.equal(view.currency, "CNY");
});

await ok("view: USD currency converts cost (fixed FX) and keeps balance native", () => {
  const unit = createUsageBalanceProjection(makeEnv({ currency: "USD" }));
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-pro" } }, reason: "initial" }, TUE_1400_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 1000, outputTokens: 1000 } }, TUE_1400_BJ));
  const view = unit.wire.view(state);
  // pro peak: (1000*9 + 1000*27)/1e6 = 36000/1e6 = 0.036 CNY 鈫?* 0.14 USD
  const expectedCny = 0.036;
  assert.ok(Math.abs(view.totalCost - expectedCny * CNY_TO_USD) < 1e-12);
  assert.equal(view.currency, "USD");
  assert.equal(view.fxRate, CNY_TO_USD);
  assert.equal(view.balance.total, 41.7, "balance stays in native currency");
});

await ok("view: every view passes the strict zod view schema (incl. empty session)", () => {
  const unit = createUsageBalanceProjection(makeEnv({}));
  // Empty session: init view must validate too.
  const viewSchema = unit.wire.viewSchema;
  const empty = unit.wire.view(unit.init());
  assert.equal(viewSchema.safeParse(empty).success, true);

  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 123, outputTokens: 456, cacheReadTokens: 78, cacheWriteTokens: 9 } }, MON_1000_BJ));
  const view = unit.wire.view(state);
  assert.equal(viewSchema.safeParse(view).success, true);
});

await ok("view: price override changes the cost without refolding", () => {
  // Same events, different priceOverrides 鈫?different cost, same tokens.
  const events = [
    event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ),
    event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 1000, outputTokens: 0 } }, MON_1000_BJ)
  ];
  const run = (overrides) => {
    const unit = createUsageBalanceProjection(makeEnv(overrides));
    let state = unit.init();
    for (const e of events) state = unit.apply(state, e);
    return unit.wire.view(state);
  };
  const base = run({});
  const overridden = run({ priceOverrides: { "deepseek-v4-flash": { inputPerM: 6 } } });
  assert.equal(overridden.tokens.uncachedInputTokens, base.tokens.uncachedInputTokens);
  assert.ok(overridden.totalCost > base.totalCost, "override raises cost");
  assert.ok(Math.abs(overridden.totalCost - 0.006) < 1e-12, "1000 * 6 / 1e6 = 0.006");
});

await ok("apply returns same reference for unrelated events (zero downstream work)", () => {
  const unit = createUsageBalanceProjection(makeEnv({}));
  const state = unit.init();
  const next = unit.apply(state, event("user/message", { content: [] }, MON_1000_BJ));
  assert.equal(next, state);
});

// ---------------------------------------------------------------------------
// Provider-aware view (harness linkage): official vs third-party cost modes.
// ---------------------------------------------------------------------------
const OFFICIAL_PROVIDER = { id: "deepseek", baseURL: "https://api.deepseek.com/v1", official: true };
const PROXY_PROVIDER = { id: "idea-ds", baseURL: "https://ai.ideatech.info/v1", official: false };

await ok("view: official provider resolves base URL and official cost mode", () => {
  const unit = createUsageBalanceProjection(makeEnv({ providers: { deepseek: OFFICIAL_PROVIDER } }));
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 1000, outputTokens: 0 } }, MON_1000_BJ));
  const view = unit.wire.view(state);
  assert.equal(view.provider.id, "deepseek");
  assert.equal(view.provider.baseURL, "https://api.deepseek.com/v1");
  assert.equal(view.provider.official, true);
  assert.equal(view.costMode, "official");
  assert.ok(Math.abs(view.totalCost - 0.003) < 1e-12, "official peak cost 1000*3/1e6");
});

await ok("view: third-party without configured prices shows usage mode (cost zeroed)", () => {
  const unit = createUsageBalanceProjection(makeEnv({ providers: { "idea-ds": PROXY_PROVIDER } }));
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "idea-ds", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 1000, outputTokens: 500 } }, MON_1000_BJ));
  const view = unit.wire.view(state);
  assert.equal(view.provider.official, false);
  assert.equal(view.costMode, "third-party-usage");
  assert.equal(view.totalCost, 0, "no invented cost without configured prices");
  assert.equal(view.tokens.uncachedInputTokens, 1000);
  assert.equal(view.tokens.outputTokens, 500);
});

await ok("view: third-party with configured flat prices bills flat (no peak halving)", () => {
  const unit = createUsageBalanceProjection(makeEnv({
    providers: { "idea-ds": PROXY_PROVIDER },
    thirdPartyPrices: { "deepseek-v4-flash": { cacheReadPerM: 0.5, inputPerM: 5, outputPerM: 15 } }
  }));
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "idea-ds", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 100, outputTokens: 50 } }, MON_1000_BJ)); // peak
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 2, message: {}, usage: { inputTokens: 200, outputTokens: 300 } }, MON_1300_BJ)); // off-peak
  const view = unit.wire.view(state);
  assert.equal(view.costMode, "third-party-priced");
  // Flat: (100*5 + 50*15) + (200*5 + 300*15) all at full price, no halving.
  const expected = (500 + 750 + 1000 + 4500) / 1e6;
  assert.ok(Math.abs(view.totalCost - expected) < 1e-12, `flat cost ${view.totalCost} vs ${expected}`);
});

await ok("view: provider falls back to the harness default route before any request", () => {
  const unit = createUsageBalanceProjection(makeEnv({
    providers: { "idea-ds": PROXY_PROVIDER },
    defaultProviderId: "idea-ds"
  }));
  const view = unit.wire.view(unit.init());
  assert.equal(view.provider.id, "idea-ds");
  assert.equal(view.provider.official, false);
  assert.equal(view.costMode, "third-party-usage");
  assert.equal(view.totalCost, 0);
});

await ok("view: unresolvable provider keeps official behavior (backwards compatible)", () => {
  const unit = createUsageBalanceProjection(makeEnv({})); // no getProvider entries
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 1000, outputTokens: 0 } }, MON_1000_BJ));
  const view = unit.wire.view(state);
  assert.equal(view.provider, null);
  assert.equal(view.costMode, "official");
  assert.ok(Math.abs(view.totalCost - 0.003) < 1e-12);
});

// ---------------------------------------------------------------------------
// Harness linkage helpers (lib/harness.js).
// ---------------------------------------------------------------------------
await ok("harness: isOfficialBaseUrl only matches the official host", async () => {
  const { isOfficialBaseUrl, OFFICIAL_HOST } = await import("../lib/harness.js");
  assert.equal(isOfficialBaseUrl("https://api.deepseek.com/v1"), true);
  assert.equal(isOfficialBaseUrl("https://api.deepseek.com"), true);
  assert.equal(isOfficialBaseUrl("https://ai.ideatech.info/v1"), false);
  assert.equal(isOfficialBaseUrl(""), false);
  assert.equal(isOfficialBaseUrl(null), false);
  assert.equal(OFFICIAL_HOST, "api.deepseek.com");
});

await ok("harness: resolveProviderInfo reads llm-pi-ai providers from the settings service", async () => {
  const { resolveProviderInfo } = await import("../lib/harness.js");
  const settings = {
    get: (ns) => ns === "llm-pi-ai"
      ? { providers: { "idea-ds": { baseURL: "https://ai.ideatech.info/v1" } } }
      : void 0
  };
  const proxy = resolveProviderInfo(settings, "idea-ds");
  assert.equal(proxy.baseURL, "https://ai.ideatech.info/v1");
  assert.equal(proxy.official, false);
  const official = resolveProviderInfo(settings, "deepseek");
  assert.equal(official.baseURL, "https://api.deepseek.com/v1", "builtin deepseek route falls back to the official default");
  assert.equal(official.official, true);
  assert.equal(resolveProviderInfo(settings, ""), null);
  assert.equal(resolveProviderInfo(void 0, "idea-ds"), null);
});

await ok("harness: defaultProviderId reads the agent-default-model route", async () => {
  const { defaultProviderId } = await import("../lib/harness.js");
  const settings = { get: (ns) => ns === "agent-default-model" ? { provider: "idea-ds", model: "deepseek-v4-flash" } : void 0 };
  assert.equal(defaultProviderId(settings), "idea-ds");
  assert.equal(defaultProviderId({ get: () => void 0 }), null);
});

await ok("harness: resolveThirdPartyPrice has no builtin fallback (unconfigured = null)", async () => {
  const { resolveThirdPartyPrice } = await import("../lib/harness.js");
  const table = { "deepseek-v4-flash": { cacheReadPerM: 0.5, inputPerM: 5, outputPerM: 15 } };
  assert.equal(resolveThirdPartyPrice(table, "idea-ds/deepseek-v4-flash").inputPerM, 5);
  assert.equal(resolveThirdPartyPrice(table, "deepseek-v4-flash").inputPerM, 5);
  assert.equal(resolveThirdPartyPrice(table, "deepseek-v4-pro"), null, "unconfigured model must not fall back to builtins");
  assert.equal(resolveThirdPartyPrice(table, "unknown/model"), null);
  assert.equal(resolveThirdPartyPrice({}, "deepseek-v4-flash"), null);
  assert.equal(resolveThirdPartyPrice(null, "deepseek-v4-flash"), null);
});

await ok("fold: identical re-reported usage for the same step is a no-op", () => {
  const unit = createUsageBalanceProjection(makeEnv({}));
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  const usage = { inputTokens: 100, outputTokens: 50 };
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage }, MON_1000_BJ));
  const before = state;
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage }, MON_1000_BJ));
  assert.equal(state, before, "same reference when nothing changed");
});

await ok("fold: header change re-attributes later usage to the new model", () => {
  const unit = createUsageBalanceProjection(makeEnv({}));
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 100, outputTokens: 0 } }, MON_1000_BJ));
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-pro" } }, reason: "change" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 2, message: {}, usage: { inputTokens: 0, outputTokens: 100 } }, MON_1000_BJ));
  assert.ok(state.byModel["deepseek/deepseek-v4-flash"], "flash bucket present");
  assert.ok(state.byModel["deepseek/deepseek-v4-pro"], "pro bucket present");
  assert.equal(state.byModel["deepseek/deepseek-v4-pro"].peak.outputTokens, 100);
});

// ---------------------------------------------------------------------------
// zod schema sanity on the state schema itself.
// ---------------------------------------------------------------------------
await ok("state schema round-trips (JSON-cache precondition)", () => {
  const unit = createUsageBalanceProjection(makeEnv({}));
  let state = unit.init();
  state = unit.apply(state, event("request/header", { header: { config: { provider: "deepseek", model: "deepseek-v4-flash" } }, reason: "initial" }, MON_1000_BJ));
  state = unit.apply(state, event("assistant/message", { turn: 1, step: 1, message: {}, usage: { inputTokens: 1, outputTokens: 2, cacheReadTokens: 3, cacheWriteTokens: 4 } }, MON_1000_BJ));
  const cloned = JSON.parse(JSON.stringify(state));
  assert.equal(unit.stateSchema.safeParse(cloned).success, true);
  // Fold continues from the rehydrated state.
  const next = unit.apply(cloned, event("assistant/message", { turn: 1, step: 2, message: {}, usage: { inputTokens: 5, outputTokens: 6 } }, MON_1000_BJ));
  assert.equal(next.byModel["deepseek/deepseek-v4-flash"].peak.uncachedInputTokens, 6);
});

// ---------------------------------------------------------------------------
// Schemastery Config schema (plugin config / settings namespace schema).
// ---------------------------------------------------------------------------
await ok("Config schema resolves defaults for an empty section", async () => {
  const { Config } = await import("../lib/index.js");
  const resolved = Config({});
  assert.equal(resolved.showBalance, true);
  assert.equal(resolved.refreshInterval, 60);
  assert.equal(resolved.currency, "auto");
  assert.equal(resolved.balanceMode, "balance");
  assert.equal(resolved.balanceBaseUrl, "");
  assert.deepEqual(resolved.priceOverrides, {});
  assert.deepEqual(resolved.thirdPartyPrices, {});
});
await ok("Config schema resolves a full user section", async () => {
  const { Config, inject } = await import("../lib/index.js");
  assert.deepEqual([...inject].sort(), ["credentials", "sessionProjections", "timer"]);
  const resolved = Config({
    showBalance: false,
    refreshInterval: 120,
    currency: "USD",
    balanceMode: "usage",
    balanceBaseUrl: "https://ai.ideatech.info",
    priceOverrides: { "deepseek-v4-flash": { inputPerM: 5 } },
    thirdPartyPrices: { "deepseek-v4-flash": { inputPerM: 7 } }
  });
  assert.equal(resolved.showBalance, false);
  assert.equal(resolved.refreshInterval, 120);
  assert.equal(resolved.currency, "USD");
  assert.equal(resolved.balanceMode, "usage");
  assert.equal(resolved.balanceBaseUrl, "https://ai.ideatech.info");
  assert.equal(resolved.priceOverrides["deepseek-v4-flash"].inputPerM, 5);
  assert.equal(resolved.thirdPartyPrices["deepseek-v4-flash"].inputPerM, 7);
});

// ---------------------------------------------------------------------------
// Balance service state machine (stubbed fetch).
// ---------------------------------------------------------------------------
const balanceTarget = () => ({ mode: "balance", baseUrl: "https://api.deepseek.com" });

await ok("balance: ok / failed / missing-key states via stubbed fetch", async () => {
  const { BalanceService } = await import("../lib/balance.js");

  const originalFetch = globalThis.fetch;
  const originalEnv = process.env.DEEPSEEK_API_KEY;
  try {
    // ok path
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ is_available: true, balance_infos: [{ currency: "CNY", total_balance: "41.70" }] })
    });
    process.env.DEEPSEEK_API_KEY = "sk-test";
    const service = new BalanceService({ get: () => void 0 }, () => 60000, balanceTarget);
    await service.refresh();
    assert.equal(service.snapshot().status, "ok");
    assert.equal(service.snapshot().total, 41.7);
    assert.equal(service.snapshot().currency, "CNY");
    assert.equal(service.snapshot().mode, "balance");

    // failed path (HTTP error after retries — stub always fails fast)
    globalThis.fetch = async () => ({ ok: false, status: 401 });
    await service.refresh();
    assert.equal(service.snapshot().status, "failed");
    assert.match(service.snapshot().message ?? "", /401/);

    // missing-key path
    delete process.env.DEEPSEEK_API_KEY;
    const noKey = new BalanceService({ get: () => void 0 }, () => 60000, balanceTarget);
    await noKey.refresh();
    assert.equal(noKey.snapshot().status, "missing-key");

    // loading initial snapshot
    const fresh = new BalanceService({ get: () => void 0 }, () => 60000, balanceTarget);
    assert.equal(fresh.snapshot().status, "loading");
    assert.equal(fresh.snapshot().mode, "balance");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEnv === void 0) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = originalEnv;
  }
});

await ok("balance: usage mode parses total_usage cents as USD and hits the configured base URL", async () => {
  const { BalanceService, DEFAULT_BASE_URL, USAGE_CENTS_TO_UNIT } = await import("../lib/balance.js");

  const originalFetch = globalThis.fetch;
  const originalEnv = process.env.DEEPSEEK_API_KEY;
  try {
    const requested = [];
    globalThis.fetch = async (url) => {
      requested.push(String(url));
      return { ok: true, json: async () => ({ object: "list", total_usage: 44.549 }) };
    };
    process.env.DEEPSEEK_API_KEY = "sk-proxy";
    const service = new BalanceService({ get: () => void 0 }, () => 60000, () => ({ mode: "usage", baseUrl: "https://ai.ideatech.info/" }));
    await service.refresh();
    assert.equal(service.snapshot().status, "ok");
    assert.ok(Math.abs(service.snapshot().total - 44.549 / USAGE_CENTS_TO_UNIT) < 1e-12, "cents → USD units");
    assert.equal(service.snapshot().currency, "USD");
    assert.equal(service.snapshot().mode, "usage");
    assert.equal(requested.length, 1);
    assert.equal(requested[0], "https://ai.ideatech.info/v1/dashboard/billing/usage", "base URL trimmed + usage path");

    // empty base URL falls back to the official default
    const official = new BalanceService({ get: () => void 0 }, () => 60000, () => ({ mode: "balance", baseUrl: "" }));
    await official.refresh();
    assert.equal(requested[1], DEFAULT_BASE_URL + "/user/balance");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEnv === void 0) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = originalEnv;
  }
});

await ok("balance: malformed usage response degrades to failed", async () => {
  const { BalanceService } = await import("../lib/balance.js");
  const originalFetch = globalThis.fetch;
  const originalEnv = process.env.DEEPSEEK_API_KEY;
  try {
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ object: "list" }) });
    process.env.DEEPSEEK_API_KEY = "sk-proxy";
    const service = new BalanceService({ get: () => void 0 }, () => 60000, () => ({ mode: "usage", baseUrl: "https://ai.ideatech.info" }));
    await service.refresh();
    assert.equal(service.snapshot().status, "failed");
    assert.equal(service.snapshot().mode, "usage");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalEnv === void 0) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = originalEnv;
  }
});

console.log(`\nAll ${passed} smoke checks passed.`);
