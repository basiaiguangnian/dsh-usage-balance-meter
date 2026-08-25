/**
 * Harness provider linkage: resolve the API provider behind the current
 * session from the harness `settings` service (`llm-pi-ai` namespace and the
 * `agent-default-model` default route), and the third-party flat-price table.
 *
 * The projection fold already tracks the per-session provider id from
 * `request/header` events; this module maps that id to a display base URL and
 * an official/third-party flag so the dock can show the actual endpoint and
 * switch cost/usage display accordingly.
 *
 * @module dsh-usage-balance-meter/harness
 */

/** The hostname that marks a provider as the official DeepSeek endpoint. */
export const OFFICIAL_HOST = "api.deepseek.com";

/** Default official endpoint shown when the provider is the built-in deepseek. */
export const OFFICIAL_DEFAULT_BASE_URL = "https://api.deepseek.com/v1";

/**
 * Whether a base URL points at the official DeepSeek endpoint.
 * @param {string|null|undefined} baseURL - provider base URL.
 * @returns {boolean} true when the URL's hostname is the official host.
 */
export function isOfficialBaseUrl(baseURL) {
  if (typeof baseURL !== "string" || baseURL.length === 0) return false;
  try {
    return new URL(baseURL).hostname === OFFICIAL_HOST;
  } catch {
    return false;
  }
}

/**
 * Resolve one provider's display info from the harness settings service.
 * @param {{get?: (ns: string) => unknown}|null|undefined} settings - optional `settings` service.
 * @param {string|null|undefined} providerId - provider route id (from the session header or the default route).
 * @returns {{id: string, baseURL: string|null, official: boolean}|null} display info, or null without an id.
 */
export function resolveProviderInfo(settings, providerId) {
  if (settings === null || settings === void 0) return null;
  if (typeof providerId !== "string" || providerId.length === 0) return null;
  let baseURL = null;
  try {
    const llm = settings?.get?.("llm-pi-ai");
    baseURL = llm?.providers?.[providerId]?.baseURL ?? null;
  } catch {
    baseURL = null;
  }
  if (typeof baseURL !== "string" || baseURL.length === 0) {
    // Builtin official route has a catalog default even without a config entry.
    if (providerId === "deepseek") {
      baseURL = OFFICIAL_DEFAULT_BASE_URL;
    } else {
      baseURL = null;
    }
  }
  return { id: providerId, baseURL, official: isOfficialBaseUrl(baseURL) };
}

/**
 * Read the harness's default model route (agent-default-model namespace).
 * @param {{get?: (ns: string) => unknown}|null|undefined} settings - optional `settings` service.
 * @returns {string|null} the default provider id, or null when unavailable.
 */
export function defaultProviderId(settings) {
  try {
    const route = settings?.get?.("agent-default-model");
    return typeof route?.provider === "string" && route.provider.length > 0 ? route.provider : null;
  } catch {
    return null;
  }
}

/**
 * Resolve a third-party flat price for a model key. Unlike the official
 * `resolvePrice`, there is NO builtin fallback: an unconfigured model yields
 * null so the client knows to show usage instead of an invented cost.
 * @param {Record<string, {cacheReadPerM: number, inputPerM: number, outputPerM: number}>|null|undefined} prices - the third-party price table.
 * @param {string} modelKey - `provider/model` or a bare model id.
 * @returns {{cacheReadPerM: number, inputPerM: number, outputPerM: number}|null} the entry, or null when unconfigured.
 */
export function resolveThirdPartyPrice(prices, modelKey) {
  if (prices === null || prices === void 0 || typeof prices !== "object") return null;
  const bare = typeof modelKey === "string" && modelKey.includes("/") ? modelKey.slice(modelKey.indexOf("/") + 1) : modelKey;
  const exact = prices[modelKey];
  if (exact !== void 0) return exact;
  return prices[bare] ?? null;
}
