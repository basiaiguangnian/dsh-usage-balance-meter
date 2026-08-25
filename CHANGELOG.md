# Changelog

All notable changes to `dsh-usage-balance-meter` are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- Nothing yet.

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
    (`余额 ｜ 会话费用 ｜ token 用量 ｜ 峰谷标签`), reading the
    `usageBalance` and official `tokenUsage` projections.
  - Bilingual dictionaries (`zh` / `en`) in the plugin-owned `usageBalanceMeter`
    locale namespace, following the DSH UI language automatically.
  - Lightweight settings page (`settings.section`, 4 items): display toggles
    (balance / cost / peak), price overrides per model, refresh interval,
    currency (CNY / USD, default follows the interface → CNY).
- Scaffolding: `package.json` with `dsh.client` metadata, MIT `LICENSE`,
  bilingual `README.md`, `CHANGELOG.md`, `.gitignore`, and a one-command
  local installer (`npx dsh-usage-balance-meter setup` / `--remove`).

### Notes

- Compatible target: `@deepseek-ai/dsh@0.1.1-rc.2` (projection API uses the
  `stateSchema` + `wire` form).
- Cost figures are estimates based on official token accounting and the
  official price table; the official bill wins.
- USD display uses a fixed approximation rate (1 CNY ≈ 0.14 USD); the balance
  is always shown in the API's native currency.
