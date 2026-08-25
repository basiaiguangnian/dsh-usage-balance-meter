/**
 * Balance/usage service (host side only).
 *
 * Two data sources, selectable per config (`balanceMode`):
 *
 *  - mode "balance": official DeepSeek balance — `GET <base>/user/balance`
 *    with `Authorization: Bearer <DEEPSEEK_API_KEY>` (base defaults to
 *    https://api.deepseek.com).
 *  - mode "usage": OpenAI-compatible cumulative usage — `GET <base>/v1/dashboard/billing/usage`
 *    (base points at a third-party gateway such as https://ai.ideatech.info).
 *    The response field `total_usage` is in cents (USD), so the snapshot total
 *    is `total_usage / 100` with currency USD. New-API-style gateways expose no
 *    "remaining balance" concept to API keys — only cumulative usage.
 *
 * The result is cached host-side, refreshed on a timer (default 60 s,
 * configurable through settings), and transient failures are retried. The API
 * key is resolved through `ctx.credentials` with a process-env fallback and
 * NEVER leaves the host process. Failures degrade to a friendly state instead
 * of throwing into the page.
 *
 * @module dsh-usage-balance-meter/balance
 */
import { credentialRef } from "@deepseek-ai/dsh-credentials";

/** Default official DeepSeek base URL. */
export const DEFAULT_BASE_URL = "https://api.deepseek.com";
/** Endpoint path per mode. */
export const PATH_BY_MODE = Object.freeze({
  balance: "/user/balance",
  usage: "/v1/dashboard/billing/usage"
});
/** Usage responses are in cents (USD); divide by this to get units. */
export const USAGE_CENTS_TO_UNIT = 100;
/** Credential reference the plugin resolves (same key the model calls use). */
export const API_KEY_REF = "DEEPSEEK_API_KEY";
/** Per-request timeout. */
const REQUEST_TIMEOUT_MS = 15000;
/** Retry count for transient failures (initial attempt + this many retries). */
const RETRY_ATTEMPTS = 2;

/** A fresh "no data yet" snapshot (status: loading). */
export function loadingBalance(mode) {
  return {
    status: "loading",
    total: 0,
    currency: "CNY",
    fetchedAt: 0,
    mode: mode === "usage" ? "usage" : "balance"
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolve the DeepSeek API key: credentials service first, process env as a
 * fallback. Never returns a blank value.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @returns {Promise<string | undefined>} the key, or undefined when unconfigured.
 */
export async function resolveApiKey(ctx) {
  const credentials = ctx.get("credentials");
  if (credentials !== void 0) {
    try {
      const hit = await credentials.resolve(credentialRef(API_KEY_REF));
      if (typeof hit?.value === "string" && hit.value.length > 0) return hit.value;
    } catch {
      // fall through to the environment
    }
  }
  const env = process.env[API_KEY_REF];
  return typeof env === "string" && env.length > 0 ? env : void 0;
}

/** Normalize a base URL: trim, drop trailing slashes, fall back to official. */
export function normalizeBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string" || baseUrl.trim().length === 0) return DEFAULT_BASE_URL;
  return baseUrl.trim().replace(/\/+$/, "");
}

/** One fetch attempt (mode-aware parsing) with timeout. */
async function fetchOnce(key, target, signal) {
  const base = normalizeBaseUrl(target?.baseUrl);
  const mode = target?.mode === "usage" ? "usage" : "balance";
  const url = base + PATH_BY_MODE[mode];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${key}` },
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    if (mode === "usage") {
      const raw = Number(data?.total_usage);
      if (!Number.isFinite(raw)) {
        throw new Error("malformed usage response");
      }
      return { total: raw / USAGE_CENTS_TO_UNIT, currency: "USD", mode: "usage" };
    }
    const info = Array.isArray(data?.balance_infos) ? data.balance_infos[0] : void 0;
    const total = Number(info?.total_balance);
    if (!Number.isFinite(total)) {
      throw new Error("malformed balance response");
    }
    const currency = typeof info?.currency === "string" && info.currency.length > 0 ? info.currency : "CNY";
    return { total, currency, mode: "balance" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** Fetch with retries and backoff. */
async function fetchWithRetry(key, target, signal) {
  let lastError;
  for (let attempt = 0; attempt <= RETRY_ATTEMPTS; attempt += 1) {
    try {
      return await fetchOnce(key, target, signal);
    } catch (error) {
      lastError = error;
      if (signal?.aborted) throw error;
      if (attempt < RETRY_ATTEMPTS) await delay(500 * (attempt + 1));
    }
  }
  throw lastError;
}

/**
 * Host-side balance/usage service: cached snapshot + periodic refresh +
 * retry. `snapshot()` is synchronous so the usageBalance projection `view`
 * can embed the current value without an async boundary. The target (mode +
 * base URL) is read from the config on every refresh, so settings changes
 * apply live.
 */
export class BalanceService {
  /**
   * @param {import('@deepseek-ai/cordis').Context} ctx - host context.
   * @param {() => number} intervalMs - thunk returning the current refresh interval in ms.
   * @param {() => {mode: 'balance'|'usage', baseUrl: string}} getTarget - thunk returning the current data source.
   */
  constructor(ctx, intervalMs, getTarget) {
    this.ctx = ctx;
    this.intervalMs = intervalMs;
    this.getTarget = getTarget ?? (() => ({ mode: "balance", baseUrl: DEFAULT_BASE_URL }));
    this.state = loadingBalance(this.getTarget().mode);
    this.inFlight = null;
    this.timerDispose = null;
    this.disposed = false;
  }

  /** Current cached snapshot (sync; plain JSON). */
  snapshot() {
    return this.state;
  }

  /** Start the first fetch and the refresh timer (idempotent). */
  start() {
    if (this.started) return;
    this.started = true;
    this.refresh();
    this.restartTimer();
  }

  /** Restart the refresh timer with the current interval (call on settings change). */
  restartTimer() {
    if (!this.started || this.disposed) return;
    if (this.timerDispose !== null) {
      this.timerDispose();
      this.timerDispose = null;
    }
    const ms = Math.max(10000, Math.min(3600000, Math.floor(this.intervalMs() || 60000)));
    this.timerDispose = this.ctx.interval(() => {
      this.refresh();
    }, ms);
  }

  /** One refresh cycle (deduplicated; safe to call concurrently). */
  refresh() {
    if (this.disposed) return Promise.resolve();
    if (this.inFlight !== null) return this.inFlight;
    this.inFlight = (async () => {
      const target = this.getTarget?.() ?? { mode: "balance", baseUrl: DEFAULT_BASE_URL };
      const mode = target?.mode === "usage" ? "usage" : "balance";
      try {
        const key = await resolveApiKey(this.ctx);
        if (typeof key !== "string" || key.length === 0) {
          this.state = {
            status: "missing-key",
            total: 0,
            currency: "CNY",
            fetchedAt: 0,
            mode
          };
          return;
        }
        const { total, currency } = await fetchWithRetry(key, target);
        this.state = {
          status: "ok",
          total,
          currency,
          fetchedAt: Date.now(),
          mode
        };
      } catch (error) {
        this.state = {
          status: "failed",
          total: 0,
          currency: "CNY",
          fetchedAt: 0,
          mode,
          message: error instanceof Error ? error.message : String(error)
        };
      } finally {
        this.inFlight = null;
      }
    })();
    return this.inFlight;
  }

  /** Stop the timer and in-flight work (idempotent). */
  dispose() {
    this.disposed = true;
    if (this.timerDispose !== null) {
      this.timerDispose();
      this.timerDispose = null;
    }
  }
}
