/**
 * Official balance service (host side only).
 *
 * Queries `GET https://api.deepseek.com/user/balance` with
 * `Authorization: Bearer <DEEPSEEK_API_KEY>`, caches the result host-side,
 * refreshes on a timer (default 60 s, configurable through settings), and
 * retries transient failures. The API key is resolved through
 * `ctx.credentials` with a process-env fallback and NEVER leaves the host
 * process. Failures degrade to a friendly state instead of throwing into the
 * page.
 *
 * @module dsh-usage-balance-meter/balance
 */
import { credentialRef } from "@deepseek-ai/dsh-credentials";

/** Official balance endpoint. */
export const BALANCE_URL = "https://api.deepseek.com/user/balance";
/** Credential reference the plugin resolves (same key the model calls use). */
export const API_KEY_REF = "DEEPSEEK_API_KEY";
/** Per-request timeout. */
const REQUEST_TIMEOUT_MS = 15000;
/** Retry count for transient failures (initial attempt + this many retries). */
const RETRY_ATTEMPTS = 2;

/** A fresh "no data yet" snapshot (status: loading). */
export function loadingBalance() {
  return {
    status: "loading",
    total: 0,
    currency: "CNY",
    fetchedAt: 0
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

/** One balance fetch attempt with timeout. */
async function fetchBalanceOnce(key, signal) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const response = await fetch(BALANCE_URL, {
      headers: { Authorization: `Bearer ${key}` },
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    const info = Array.isArray(data?.balance_infos) ? data.balance_infos[0] : void 0;
    const total = Number(info?.total_balance);
    if (!Number.isFinite(total)) {
      throw new Error("malformed balance response");
    }
    const currency = typeof info?.currency === "string" && info.currency.length > 0 ? info.currency : "CNY";
    return { total, currency };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** Balance fetch with retries and backoff. */
async function fetchBalanceWithRetry(key, signal) {
  let lastError;
  for (let attempt = 0; attempt <= RETRY_ATTEMPTS; attempt += 1) {
    try {
      return await fetchBalanceOnce(key, signal);
    } catch (error) {
      lastError = error;
      if (signal?.aborted) throw error;
      if (attempt < RETRY_ATTEMPTS) await delay(500 * (attempt + 1));
    }
  }
  throw lastError;
}

/**
 * Host-side balance service: cached snapshot + periodic refresh + retry.
 * `snapshot()` is synchronous so the usageBalance projection `view` can embed
 * the current balance without an async boundary.
 */
export class BalanceService {
  /**
   * @param {import('@deepseek-ai/cordis').Context} ctx - host context.
   * @param {() => number} intervalMs - thunk returning the current refresh interval in ms.
   */
  constructor(ctx, intervalMs) {
    this.ctx = ctx;
    this.intervalMs = intervalMs;
    this.state = loadingBalance();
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
      try {
        const key = await resolveApiKey(this.ctx);
        if (typeof key !== "string" || key.length === 0) {
          this.state = {
            status: "missing-key",
            total: 0,
            currency: "CNY",
            fetchedAt: 0
          };
          return;
        }
        const { total, currency } = await fetchBalanceWithRetry(key);
        this.state = {
          status: "ok",
          total,
          currency,
          fetchedAt: Date.now()
        };
      } catch (error) {
        this.state = {
          status: "failed",
          total: 0,
          currency: "CNY",
          fetchedAt: 0,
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
