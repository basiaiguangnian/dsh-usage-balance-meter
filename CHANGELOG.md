# Changelog

All notable changes to `dsh-usage-balance-meter` are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-08-25

### Added

- Host-side `usageBalance` session projection (key `usageBalance`, `stateVersion 1`):
  - Folds provider-reported token usage per model (uncached input / output /
    cache read / cache write) from `assistant/chunk` + `assistant/message`,
    with the same chunk→message replace semantics as the official
    `tokenUsage` unit.
  - Buckets each usage event into the peak or off-peak window by its message
    timestamp (Beijing time, UTC+8), and prices it against the official
    peak/off-peak price table (`deepseek-v4-flash`, `deepseek-v4-pro`,
    `deepseek-v4-flash-vision-exp`).
  - Client view: `{ currency, fxRate, totalCost, byModel, tokens, peakState,
    prices, balance, updatedAt }` — cost is recomputed in `view` from the
    current effective prices, so price overrides apply without refolding.
- Host-side balance service:
  - `GET https://api.deepseek.com/user/balance` with `Authorization: Bearer`,
    key resolved through `ctx.credentials` (`DEEPSEEK_API_KEY`) with an
    environment fallback; the key never leaves the host process.
  - Host-side cache + periodic refresh (default 60 s, configurable) + retry +
    a friendly "balance fetch failed" state that never throws into the page.
- Client UI (web):
  - One-line readout registered into `conversation.composer.dock`
    (`余额 ｜ 会话费用 ｜ token 用量 ｜ 峰谷标签 ｜ 供应商调用地址`), reading
    the `usageBalance` and official `tokenUsage` projections.
  - Bilingual dictionaries (`zh` / `en`) in the plugin-owned `usageBalanceMeter`
    locale namespace, following the DSH UI language automatically.
  - Lightweight settings page (`settings.section`, 7 items): display toggles
    (balance / cost / peak), price overrides per model, refresh interval,
    currency (CNY / USD, default follows the interface → CNY), balance source,
    API base URL, and third-party flat prices.
- Scaffolding: `package.json` with `dsh.client` metadata, MIT `LICENSE`,
  bilingual `README.md`, `CHANGELOG.md`, `.gitignore`, and a one-command
  local installer (`npx dsh-usage-balance-meter setup` / `--remove`).
- Balance source is now configurable (`balanceMode`):
  - `balance` (default): official `/user/balance` against a configurable base
    URL (default `https://api.deepseek.com`).
  - `usage`: OpenAI-compatible cumulative usage
    `GET <base>/v1/dashboard/billing/usage` for third-party New-API-style
    gateways (e.g. `https://ai.ideatech.info`); `total_usage` is treated as
    cents and shown in USD (no "remaining balance" concept on such gateways).
- New settings (4 → 6 items): balance source (`balance`/`usage`) and API base
  URL; both apply live without restart. The client view/snapshot now carries
  `mode` (`balance` | `usage`), and the composer line labels the value
  accordingly (`余额 ¥41.70` / `已用 $0.45`).
- Balance service accepts a `getTarget` thunk so the mode/base URL are read
  per refresh (settings changes take effect on the next cycle).
- UI redesign prototypes: `docs/prototypes/index.html` with 4 design options
  (minimal line / pill badges / info card / two-row dashboard), each previewing
  balance vs usage, peak vs off-peak, and dark vs light themes. Chosen style:
  **v2 pill badges** with the **v4 provider-address display** merged in.
- Provider-aware display — the dock shows the **actual API endpoint** of the
  session's provider (resolved from the harness `settings` service:
  `llm-pi-ai` provider table + `agent-default-model` default route) as a pill.
- Cost presentation is now provider-aware (`view.costMode`):
  - `official` — cost from the official peak/off-peak table (unchanged);
  - `third-party-priced` — flat cost from the configured third-party table
    (no peak halving);
  - `third-party-usage` — no invented cost; the client shows **total token
    usage** and, on hover, hints that prices can be configured.
- New settings item (6 → 7): third-party provider flat prices
  (`thirdPartyPrices`, CNY per 1M tokens per model). Unconfigured models on a
  third-party provider never fall back to the official table.
- New `lib/harness.js`: `resolveProviderInfo`, `defaultProviderId`,
  `resolveThirdPartyPrice`, `isOfficialBaseUrl` (host `api.deepseek.com`).

### Changed

- `lib/balance.js`: fixed endpoint → mode-aware path + configurable base URL;
  snapshot shape extended with `mode`.
- `lib/index.js`: `Config`/`normalizeConfig` gain `balanceMode` and
  `balanceBaseUrl` (base URL trimmed, trailing slashes stripped); view schema
  gains `provider` + `costMode`; `Config`/`normalizeConfig` gain
  `thirdPartyPrices`.
- `lib/client.js`: dock rewritten as pill badges (v2 style) with the provider
  endpoint pill (v4), provider-aware cost/usage switch, and hover hint;
  settings page gains the third-party price table.
- Tests: 30 → 52 checks (usage-mode parsing, custom base URL, malformed usage
  degradation, provider resolution, cost modes, flat third-party math, harness
  helpers, third-party price config; async tests now await bodies to avoid
  fetch-stub races).

### Notes

- Compatible target: `@deepseek-ai/dsh@0.1.1-rc.2` (projection API uses the
  `stateSchema` + `wire` form).
- Cost figures are estimates based on official token accounting and the
  official price table; the official bill wins.
- USD display uses a fixed approximation rate (1 CNY ≈ 0.14 USD); the balance
  is always shown in the API's native currency.
- Built-in price table verified against the official 2026-08-17 adjustment
  (peak: flash 0.1 / 3 / 9, pro 0.3 / 9 / 27 CNY per 1M tokens) and the
  2026-08-23 rule (weekends billed at off-peak prices) — the table and the
  peak-window rule already match.
