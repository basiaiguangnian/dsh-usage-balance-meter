window.__ModuleLoader__.load({
  id: "dsh-usage-balance-meter",
  factory: (require) => {
    "use strict";
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    // ---- react interop: direct module reference (same as official bundles;
    // the loader seed word is a plain object with hooks — no __toESM wrap) ----
    var React = require("react");

    // ---------------------------------------------------------------------
    // Locale: the plugin-owned namespace (unique, no clash with official NS).
    // ---------------------------------------------------------------------
    var NS = "usageBalanceMeter";

    /** Simplified Chinese dictionary (the key-set source of truth). */
    var zh = {
      "dock.balance": "余额 {amount}",
      "dock.usage": "已用 {amount}",
      "dock.balanceFailed": "余额获取失败",
      "dock.usageFailed": "用量获取失败",
      "dock.balanceUnconfigured": "未配置密钥",
      "dock.cost": "费用 {amount}",
      "dock.usageTokens": "用量 {amount}",
      "dock.tokens": "in {input} · out {output}",
      "dock.peak": "高峰时段",
      "dock.offPeak": "空闲时段",
      "dock.src": "调用地址 {url}",
      "dock.tip": "余额/用量 ｜ 本会话费用估算 ｜ 峰谷时段 ｜ 供应商调用地址（费用按官方峰谷价或第三方配置价估算，以官方/供应商账单为准）",
      "dock.tipThirdParty": "第三方供应商未配置价格，当前显示总 token 用量；在 设置 → 费用与余额 → 第三方供应商价格 中配置价格后可显示费用估算",
      "settings.nav": "费用与余额",
      "settings.title": "费用与余额显示",
      "settings.description": "输入框下方一行显示：账户余额或代理用量 ｜ 本会话费用估算（官方峰谷价或第三方配置价）｜ 当前峰谷时段 ｜ 当前 API 供应商调用地址。密钥只在电脑端（主机侧），不会进入浏览器。",
      "settings.show.title": "显示开关",
      "settings.show.balance": "显示余额/用量",
      "settings.show.cost": "显示会话费用与 token 用量",
      "settings.show.peak": "显示峰谷标签",
      "settings.refresh.title": "余额/用量刷新间隔",
      "settings.refresh.seconds": "秒（10–3600，默认 60）",
      "settings.currency.title": "币种",
      "settings.currency.auto": "跟随界面（→ CNY）",
      "settings.currency.cny": "CNY（人民币）",
      "settings.currency.usd": "USD（美元，固定汇率约 1 CNY ≈ 0.14 USD，仅费用换算）",
      "settings.currency.balanceNote": "余额/用量按接口返回币种显示（官方余额 CNY，代理用量 USD）",
      "settings.balanceMode.title": "余额数据源",
      "settings.balanceMode.balance": "官方余额（/user/balance）",
      "settings.balanceMode.usage": "代理累计用量（/v1/dashboard/billing/usage）",
      "settings.balanceBaseUrl.title": "接口地址（可选）",
      "settings.balanceBaseUrl.hint": "留空默认官方 https://api.deepseek.com；代理模式请填网关地址，如 https://ai.ideatech.info。用量单位按网关返回（分→USD）。",
      "settings.balanceBaseUrl.placeholder": "https://api.deepseek.com",
      "settings.prices.title": "价格覆盖（元 / 百万 tokens，填峰值价，空闲自动为一半）",
      "settings.prices.model": "模型",
      "settings.prices.cacheRead": "输入·缓存命中",
      "settings.prices.input": "输入·未命中",
      "settings.prices.output": "输出",
      "settings.prices.hint": "留空使用内置官方价表；官方调价后请在此覆盖。",
      "settings.prices.placeholder": "内置 {value}",
      "settings.tpPrices.title": "第三方供应商价格（元 / 百万 tokens，平峰价，不区分峰谷）",
      "settings.tpPrices.hint": "为第三方供应商（非官方调用地址）配置价格后，费用按此价估算；留空则仅显示总 token 用量。"
    };

    /** English dictionary, checked complete against the zh key set. */
    var en = {
      "dock.balance": "{amount}",
      "dock.usage": "Used {amount}",
      "dock.balanceFailed": "Balance unavailable",
      "dock.usageFailed": "Usage unavailable",
      "dock.balanceUnconfigured": "No API key configured",
      "dock.cost": "Cost {amount}",
      "dock.usageTokens": "Used {amount}",
      "dock.tokens": "in {input} · out {output}",
      "dock.peak": "Peak hours",
      "dock.offPeak": "Off-peak",
      "dock.src": "API base URL: {url}",
      "dock.tip": "Balance/usage | this-session cost estimate | peak/off-peak window | provider API address (cost by official peak/off-peak or configured third-party prices; the official/provider bill wins)",
      "dock.tipThirdParty": "Third-party provider has no configured prices: showing total token usage. Configure prices under Settings → Balance & cost → Third-party provider prices to see a cost estimate.",
      "settings.nav": "Balance & cost",
      "settings.title": "Balance & session cost",
      "settings.description": "One line under the composer: account balance or proxy usage | this-session cost estimate (official peak/off-peak or configured third-party prices) | current peak/off-peak window | current provider API address. The API key stays on the host side and never enters the browser.",
      "settings.show.title": "Display toggles",
      "settings.show.balance": "Show balance/usage",
      "settings.show.cost": "Show session cost & token usage",
      "settings.show.peak": "Show peak/off-peak label",
      "settings.refresh.title": "Balance/usage refresh interval",
      "settings.refresh.seconds": "seconds (10–3600, default 60)",
      "settings.currency.title": "Currency",
      "settings.currency.auto": "Follow the UI (→ CNY)",
      "settings.currency.cny": "CNY",
      "settings.currency.usd": "USD (fixed approx. 1 CNY ≈ 0.14 USD; cost display only)",
      "settings.currency.balanceNote": "Balance/usage shows in the API's returned currency (official CNY, proxy usage USD)",
      "settings.balanceMode.title": "Balance source",
      "settings.balanceMode.balance": "Official balance (/user/balance)",
      "settings.balanceMode.usage": "Proxy cumulative usage (/v1/dashboard/billing/usage)",
      "settings.balanceBaseUrl.title": "API base URL (optional)",
      "settings.balanceBaseUrl.hint": "Empty = official https://api.deepseek.com; for proxy mode set the gateway URL, e.g. https://ai.ideatech.info. Usage units follow the gateway (cents → USD).",
      "settings.balanceBaseUrl.placeholder": "https://api.deepseek.com",
      "settings.prices.title": "Price overrides (CNY per 1M tokens; peak values, off-peak is half automatically)",
      "settings.prices.model": "Model",
      "settings.prices.cacheRead": "Input (cache hit)",
      "settings.prices.input": "Input (no cache)",
      "settings.prices.output": "Output",
      "settings.prices.hint": "Leave empty to use the built-in official price table; override here when DeepSeek changes pricing.",
      "settings.prices.placeholder": "built-in {value}",
      "settings.tpPrices.title": "Third-party provider prices (CNY per 1M tokens; flat, no peak/off-peak)",
      "settings.tpPrices.hint": "Configure flat prices for third-party (non-official) providers to show a cost estimate; leave empty to show total token usage only."
    };

    // ---------------------------------------------------------------------
    // Pure helpers (peak window + formatting), duplicated client-side so the
    // peak label stays live from the local clock.
    // ---------------------------------------------------------------------
    function isPeak(ts) {
      var beijing = new Date(ts + 8 * 3600 * 1000);
      var day = beijing.getUTCDay();
      if (day === 0 || day === 6) return false;
      var hour = beijing.getUTCHours();
      return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18);
    }

    function trimNumber(text) {
      return text.replace(/\.0+$/, "").replace(/\.$/, "");
    }

    function formatAmount(amount) {
      if (!Number.isFinite(amount)) return "0";
      var fixed = amount >= 100 ? amount.toFixed(0) : amount >= 1 ? amount.toFixed(2) : amount.toFixed(4);
      return trimNumber(fixed);
    }

    function formatCurrency(amount, currency) {
      var symbol = currency === "USD" ? "$" : "¥";
      return symbol + formatAmount(amount);
    }

    function formatTokens(value) {
      if (value >= 1e6) return trimNumber((value / 1e6).toFixed(1)) + "M";
      if (value >= 1e3) return trimNumber((value / 1e3).toFixed(1)) + "k";
      return String(value);
    }

    function currencySymbol(currency) {
      return currency === "USD" ? "$" : "¥";
    }

    // ---------------------------------------------------------------------
    // The composer dock readout (v2 pill style + v4 provider address):
    // 余额/用量 ｜ 费用或用量 ｜ token ｜ 峰谷 ｜ 供应商调用地址
    // ---------------------------------------------------------------------
    function UsageBalanceDock({ useProjection, t, scope }) {
      var value = useProjection("usageBalance");
      var usage = useProjection("tokenUsage");
      var settings = useScopeSnapshotSafe(scope);
      var cfg = settings?.value ?? {};
      var showBalance = cfg.showBalance !== false;
      var showCost = cfg.showCost !== false;
      var showPeak = cfg.showPeak !== false;

      // Keep the peak label live from the local clock (host value as fallback).
      var now = React.useState(function () { return Date.now(); });
      var setNow = now[1];
      React.useEffect(function () {
        var id = setInterval(function () { setNow(Date.now()); }, 30000);
        return function () { clearInterval(id); };
      }, []);

      var pills = [];
      var peak = value !== void 0 && value.peakState !== void 0 && typeof value.peakState.peak === "boolean"
        ? value.peakState.peak
        : isPeak(now[0]);

      if (showBalance && value !== void 0 && value.balance !== null && value.balance !== void 0) {
        if (value.balance.status === "ok") {
          var amount = value.balance.mode === "usage"
            ? t("dock.usage", { amount: formatCurrency(value.balance.total, value.balance.currency) })
            : t("dock.balance", { amount: formatCurrency(value.balance.total, value.balance.currency) });
          pills.push(React.createElement("span", { key: "bal", className: "dsh-ub-pill" }, amount));
        } else if (value.balance.status === "failed") {
          pills.push(React.createElement("span", { key: "bal", className: "dsh-ub-pill dsh-ub-pill-warn" },
            t(value.balance.mode === "usage" ? "dock.usageFailed" : "dock.balanceFailed")));
        } else if (value.balance.status === "missing-key") {
          pills.push(React.createElement("span", { key: "bal", className: "dsh-ub-pill dsh-ub-pill-warn" }, t("dock.balanceUnconfigured")));
        }
        // "loading" renders nothing yet (the next projection emission carries it).
      }

      if (showCost && value !== void 0) {
        if (value.costMode === "third-party-usage") {
          // Third-party without configured prices: show total token usage and
          // hint (on hover) that prices can be configured.
          var totalTokens = (value.tokens?.uncachedInputTokens ?? 0) + (value.tokens?.outputTokens ?? 0) +
            (value.tokens?.cacheReadTokens ?? 0) + (value.tokens?.cacheWriteTokens ?? 0);
          if (totalTokens > 0) {
            pills.push(React.createElement("span", { key: "cost", className: "dsh-ub-pill dsh-ub-pill-cost", title: t("dock.tipThirdParty") },
              t("dock.usageTokens", { amount: formatTokens(totalTokens) })));
          }
        } else if (value.totalCost > 0) {
          pills.push(React.createElement("span", { key: "cost", className: "dsh-ub-pill dsh-ub-pill-cost" },
            t("dock.cost", { amount: formatCurrency(value.totalCost, value.currency) })));
        }
        var billedIn = usage !== void 0
          ? (usage.uncachedInputTokens ?? 0) + (usage.cacheReadTokens ?? 0) + (usage.cacheWriteTokens ?? 0)
          : (value.tokens?.uncachedInputTokens ?? 0) + (value.tokens?.cacheReadTokens ?? 0) + (value.tokens?.cacheWriteTokens ?? 0);
        var output = usage !== void 0 ? (usage.outputTokens ?? 0) : (value.tokens?.outputTokens ?? 0);
        if (billedIn > 0 || output > 0) {
          pills.push(React.createElement("span", { key: "tok", className: "dsh-ub-pill" },
            t("dock.tokens", { input: formatTokens(billedIn), output: formatTokens(output) })));
        }
      }

      if (showPeak) {
        pills.push(React.createElement("span", { key: "peak", className: "dsh-ub-pill" + (peak ? " dsh-ub-pill-peak" : "") },
          t(peak ? "dock.peak" : "dock.offPeak")));
      }

      if (value !== void 0 && value.provider !== null && value.provider !== void 0) {
        var srcText = value.provider.baseURL !== null ? value.provider.baseURL : value.provider.id;
        pills.push(React.createElement("span", { key: "src", className: "dsh-ub-pill dsh-ub-pill-src", title: t("dock.src", { url: srcText }) }, srcText));
      }

      if (pills.length === 0) return null;

      return React.createElement(
        "span",
        {
          className: "dsh-usage-balance-dock",
          title: t("dock.tip"),
          "data-peak": peak ? "true" : void 0
        },
        pills
      );
    }

    // ---------------------------------------------------------------------
    // Settings page (settings.section): 4 items.
    // ---------------------------------------------------------------------
    function useScopeSnapshotSafe(scope) {
      if (scope === void 0) return void 0;
      // React 17 compatible subscription (DSH's prebuilt vendor bundle ships
      // React 17, which lacks React 18's useSyncExternalStore). Manual
      // useState + useEffect subscribe is equivalent and works on both.
      var snap = React.useState(function () { return scope.getSnapshot(); });
      var setSnap = snap[1];
      React.useEffect(function () {
        return scope.subscribe(function () { setSnap(scope.getSnapshot()); });
      }, [scope]);
      return snap[0];
    }

    function SettingsSection({ t, scope }) {
      var snapshot = useScopeSnapshotSafe(scope);
      var value = snapshot?.value ?? {};
      var writable = snapshot?.writable !== false;

      var refresh = React.useState(function () {
        var current = Number(value.refreshInterval);
        return Number.isFinite(current) && current > 0 ? String(current) : "60";
      });
      var setRefresh = refresh[1];

      var currency = React.useState(function () {
        return value.currency === "CNY" || value.currency === "USD" ? value.currency : "auto";
      });
      var setCurrency = currency[1];

      var balanceMode = React.useState(function () {
        return value.balanceMode === "usage" ? "usage" : "balance";
      });
      var setBalanceMode = balanceMode[1];

      var baseUrl = React.useState(function () {
        return typeof value.balanceBaseUrl === "string" ? value.balanceBaseUrl : "";
      });
      var setBaseUrl = baseUrl[1];

      // Price override drafts: strings per field; "" = use built-in.
      var priceDrafts = React.useState(function () { return draftFromOverrides(value.priceOverrides); });
      var setPriceDrafts = priceDrafts[1];

      // Third-party flat-price drafts (empty table = usage-only display).
      var tpDrafts = React.useState(function () { return draftFromOverrides(value.thirdPartyPrices); });
      var setTpDrafts = tpDrafts[1];

      function applyPriceDrafts(nextDrafts) {
        setPriceDrafts(nextDrafts);
        var overrides = {};
        for (var model of Object.keys(nextDrafts)) {
          var fields = {};
          if (nextDrafts[model].cacheReadPerM !== "") fields.cacheReadPerM = Number(nextDrafts[model].cacheReadPerM);
          if (nextDrafts[model].inputPerM !== "") fields.inputPerM = Number(nextDrafts[model].inputPerM);
          if (nextDrafts[model].outputPerM !== "") fields.outputPerM = Number(nextDrafts[model].outputPerM);
          if (Object.keys(fields).length > 0) overrides[model] = fields;
        }
        scope.set("priceOverrides", overrides).catch(function () {});
      }

      function setNumberField(model, field, raw) {
        var sanitized = raw.replace(/[^0-9.]/g, "");
        var next = Object.assign({}, priceDrafts[0], { [model]: Object.assign({}, priceDrafts[0][model], { [field]: sanitized }) });
        applyPriceDrafts(next);
      }

      function applyTpDrafts(nextDrafts) {
        setTpDrafts(nextDrafts);
        var overrides = {};
        for (var model of Object.keys(nextDrafts)) {
          var fields = {};
          if (nextDrafts[model].cacheReadPerM !== "") fields.cacheReadPerM = Number(nextDrafts[model].cacheReadPerM);
          if (nextDrafts[model].inputPerM !== "") fields.inputPerM = Number(nextDrafts[model].inputPerM);
          if (nextDrafts[model].outputPerM !== "") fields.outputPerM = Number(nextDrafts[model].outputPerM);
          if (Object.keys(fields).length > 0) overrides[model] = fields;
        }
        scope.set("thirdPartyPrices", overrides).catch(function () {});
      }

      function setTpNumberField(model, field, raw) {
        var sanitized = raw.replace(/[^0-9.]/g, "");
        var next = Object.assign({}, tpDrafts[0], { [model]: Object.assign({}, tpDrafts[0][model], { [field]: sanitized }) });
        applyTpDrafts(next);
      }

      function setRefreshInterval(raw) {
        var sanitized = raw.replace(/[^0-9]/g, "");
        setRefresh(sanitized);
        var n = Number(sanitized);
        if (Number.isFinite(n) && n >= 10 && n <= 3600) {
          scope.set("refreshInterval", Math.floor(n)).catch(function () {});
        }
      }

      function setCurrency(next) {
        setCurrency(next);
        scope.set("currency", next).catch(function () {});
      }

      function setBalanceModeNext(next) {
        setBalanceMode(next);
        scope.set("balanceMode", next).catch(function () {});
      }

      function setBaseUrlNext(raw) {
        setBaseUrl(raw);
        scope.set("balanceBaseUrl", raw).catch(function () {});
      }

      function setToggle(field, checked) {
        scope.set(field, checked).catch(function () {});
      }

      var models = Object.keys(BUILTIN_MODELS);

      return React.createElement(
        "div",
        { className: "dsh-usage-balance-settings" },
        React.createElement("h2", null, t("settings.title")),
        React.createElement("p", { className: "dsh-ub-desc" }, t("settings.description")),

        React.createElement("fieldset", { className: "dsh-ub-group" },
          React.createElement("legend", null, t("settings.show.title")),
          React.createElement("label", { className: "dsh-ub-row" },
            React.createElement("input", { type: "checkbox", checked: value.showBalance !== false, disabled: !writable, onChange: function (event) { setToggle("showBalance", event.target.checked); } }),
            React.createElement("span", null, t("settings.show.balance"))
          ),
          React.createElement("label", { className: "dsh-ub-row" },
            React.createElement("input", { type: "checkbox", checked: value.showCost !== false, disabled: !writable, onChange: function (event) { setToggle("showCost", event.target.checked); } }),
            React.createElement("span", null, t("settings.show.cost"))
          ),
          React.createElement("label", { className: "dsh-ub-row" },
            React.createElement("input", { type: "checkbox", checked: value.showPeak !== false, disabled: !writable, onChange: function (event) { setToggle("showPeak", event.target.checked); } }),
            React.createElement("span", null, t("settings.show.peak"))
          )
        ),

        React.createElement("div", { className: "dsh-ub-group" },
          React.createElement("div", { className: "dsh-ub-label" }, t("settings.refresh.title")),
          React.createElement("div", { className: "dsh-ub-row-inline" },
            React.createElement("input", {
              type: "number", min: 10, max: 3600, value: refresh[0], disabled: !writable,
              onChange: function (event) { setRefreshInterval(event.target.value); }
            }),
            React.createElement("span", { className: "dsh-ub-hint" }, t("settings.refresh.seconds"))
          )
        ),

        React.createElement("div", { className: "dsh-ub-group" },
          React.createElement("div", { className: "dsh-ub-label" }, t("settings.currency.title")),
          React.createElement("select", { value: currency[0], disabled: !writable, onChange: function (event) { setCurrency(event.target.value); } },
            React.createElement("option", { value: "auto" }, t("settings.currency.auto")),
            React.createElement("option", { value: "CNY" }, t("settings.currency.cny")),
            React.createElement("option", { value: "USD" }, t("settings.currency.usd"))
          ),
          React.createElement("div", { className: "dsh-ub-hint" }, t("settings.currency.balanceNote"))
        ),

        React.createElement("div", { className: "dsh-ub-group" },
          React.createElement("div", { className: "dsh-ub-label" }, t("settings.balanceMode.title")),
          React.createElement("select", { value: balanceMode[0], disabled: !writable, onChange: function (event) { setBalanceModeNext(event.target.value); } },
            React.createElement("option", { value: "balance" }, t("settings.balanceMode.balance")),
            React.createElement("option", { value: "usage" }, t("settings.balanceMode.usage"))
          )
        ),

        React.createElement("div", { className: "dsh-ub-group" },
          React.createElement("div", { className: "dsh-ub-label" }, t("settings.balanceBaseUrl.title")),
          React.createElement("input", {
            type: "text", className: "dsh-ub-url", value: baseUrl[0], disabled: !writable,
            placeholder: t("settings.balanceBaseUrl.placeholder"),
            onChange: function (event) { setBaseUrlNext(event.target.value); }
          }),
          React.createElement("div", { className: "dsh-ub-hint" }, t("settings.balanceBaseUrl.hint"))
        ),

        React.createElement("div", { className: "dsh-ub-group" },
          React.createElement("div", { className: "dsh-ub-label" }, t("settings.prices.title")),
          React.createElement("table", { className: "dsh-ub-prices" },
            React.createElement("thead", null,
              React.createElement("tr", null,
                React.createElement("th", null, t("settings.prices.model")),
                React.createElement("th", null, t("settings.prices.cacheRead")),
                React.createElement("th", null, t("settings.prices.input")),
                React.createElement("th", null, t("settings.prices.output"))
              )
            ),
            React.createElement("tbody", null,
              models.map(function (model) {
                var builtin = BUILTIN_MODELS[model];
                var draft = priceDrafts[0][model] ?? { cacheReadPerM: "", inputPerM: "", outputPerM: "" };
                return React.createElement("tr", { key: model },
                  React.createElement("td", { className: "dsh-ub-model" }, model),
                  React.createElement("td", null,
                    React.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.cacheReadPerM, disabled: !writable,
                      placeholder: t("settings.prices.placeholder", { value: String(builtin.cacheReadPerM) }),
                      onChange: function (event) { setNumberField(model, "cacheReadPerM", event.target.value); }
                    })
                  ),
                  React.createElement("td", null,
                    React.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.inputPerM, disabled: !writable,
                      placeholder: t("settings.prices.placeholder", { value: String(builtin.inputPerM) }),
                      onChange: function (event) { setNumberField(model, "inputPerM", event.target.value); }
                    })
                  ),
                  React.createElement("td", null,
                    React.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.outputPerM, disabled: !writable,
                      placeholder: t("settings.prices.placeholder", { value: String(builtin.outputPerM) }),
                      onChange: function (event) { setNumberField(model, "outputPerM", event.target.value); }
                    })
                  )
                );
              })
            )
          ),
          React.createElement("div", { className: "dsh-ub-hint" }, t("settings.prices.hint"))
        ),

        React.createElement("div", { className: "dsh-ub-group" },
          React.createElement("div", { className: "dsh-ub-label" }, t("settings.tpPrices.title")),
          React.createElement("table", { className: "dsh-ub-prices" },
            React.createElement("thead", null,
              React.createElement("tr", null,
                React.createElement("th", null, t("settings.prices.model")),
                React.createElement("th", null, t("settings.prices.cacheRead")),
                React.createElement("th", null, t("settings.prices.input")),
                React.createElement("th", null, t("settings.prices.output"))
              )
            ),
            React.createElement("tbody", null,
              models.map(function (model) {
                var draft = tpDrafts[0][model] ?? { cacheReadPerM: "", inputPerM: "", outputPerM: "" };
                return React.createElement("tr", { key: model },
                  React.createElement("td", { className: "dsh-ub-model" }, model),
                  React.createElement("td", null,
                    React.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.cacheReadPerM, disabled: !writable,
                      placeholder: "0.00",
                      onChange: function (event) { setTpNumberField(model, "cacheReadPerM", event.target.value); }
                    })
                  ),
                  React.createElement("td", null,
                    React.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.inputPerM, disabled: !writable,
                      placeholder: "0.00",
                      onChange: function (event) { setTpNumberField(model, "inputPerM", event.target.value); }
                    })
                  ),
                  React.createElement("td", null,
                    React.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.outputPerM, disabled: !writable,
                      placeholder: "0.00",
                      onChange: function (event) { setTpNumberField(model, "outputPerM", event.target.value); }
                    })
                  )
                );
              })
            )
          ),
          React.createElement("div", { className: "dsh-ub-hint" }, t("settings.tpPrices.hint"))
        )
      );
    }

    // Built-in models the settings page renders (mirror of lib/pricing.js).
    var BUILTIN_MODELS = {
      "deepseek-v4-flash": { cacheReadPerM: 0.1, inputPerM: 3.0, outputPerM: 9.0 },
      "deepseek-v4-pro": { cacheReadPerM: 0.3, inputPerM: 9.0, outputPerM: 27.0 },
      "deepseek-v4-flash-vision-exp": { cacheReadPerM: 0.1, inputPerM: 3.0, outputPerM: 9.0 }
    };

    function draftFromOverrides(overrides) {
      var drafts = {};
      for (var model of Object.keys(BUILTIN_MODELS)) {
        var override = overrides?.[model] ?? {};
        drafts[model] = {
          cacheReadPerM: Number.isFinite(Number(override.cacheReadPerM)) ? String(override.cacheReadPerM) : "",
          inputPerM: Number.isFinite(Number(override.inputPerM)) ? String(override.inputPerM) : "",
          outputPerM: Number.isFinite(Number(override.outputPerM)) ? String(override.outputPerM) : ""
        };
      }
      return drafts;
    }

    // ---------------------------------------------------------------------
    // Style (injected once, class names namespaced with the plugin id).
    // ---------------------------------------------------------------------
    var CSS = [
      ".dsh-usage-balance-dock{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,inherit)}",
      ".dsh-usage-balance-dock .dsh-ub-pill{display:inline-flex;align-items:center;padding:1px 8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,rgba(128,128,128,.14));border:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.22));font-size:12px;line-height:18px;white-space:nowrap}",
      ".dsh-usage-balance-dock .dsh-ub-pill-peak{color:var(--dsw-alias-label-primary,#e5a50a);border-color:rgba(229,165,10,.45)}",
      ".dsh-usage-balance-dock .dsh-ub-pill-warn{color:var(--dsw-alias-danger,#d9534f)}",
      ".dsh-usage-balance-dock .dsh-ub-pill-src{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;max-width:260px;overflow:hidden;text-overflow:ellipsis}",
      ".dsh-usage-balance-settings{display:flex;flex-direction:column;gap:14px;width:100%;max-width:640px;font-size:13px;line-height:20px}",
      ".dsh-usage-balance-settings h2{margin:0;font-size:16px;line-height:24px;color:var(--dsw-alias-label-primary,inherit)}",
      ".dsh-usage-balance-settings .dsh-ub-desc{margin:0;opacity:.7}",
      ".dsh-usage-balance-settings .dsh-ub-group{border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.25));border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;margin:0}",
      ".dsh-usage-balance-settings .dsh-ub-group legend{font-weight:500;padding:0 4px}",
      ".dsh-usage-balance-settings .dsh-ub-label{font-weight:500}",
      ".dsh-usage-balance-settings .dsh-ub-row{display:flex;align-items:center;gap:8px;cursor:pointer}",
      ".dsh-usage-balance-settings .dsh-ub-row-inline{display:flex;align-items:center;gap:8px}",
      ".dsh-usage-balance-settings .dsh-ub-hint{opacity:.6;font-size:12px}",
      ".dsh-usage-balance-settings input[type=\"text\"],.dsh-usage-balance-settings input[type=\"number\"],.dsh-usage-balance-settings select{background:var(--dsw-alias-bg-layer-1,transparent);color:var(--dsw-alias-label-primary,inherit);border:1px solid var(--dsw-alias-border-l2,rgba(128,128,128,.3));border-radius:6px;padding:4px 8px;font:inherit}",
      ".dsh-usage-balance-settings input[type=\"number\"]{width:96px}",
      ".dsh-usage-balance-settings input[type=\"text\"]{width:88px}",
      ".dsh-usage-balance-settings input.dsh-ub-url{width:100%;box-sizing:border-box}",
      ".dsh-usage-balance-settings .dsh-ub-prices{border-collapse:collapse;width:100%}",
      ".dsh-usage-balance-settings .dsh-ub-prices th,.dsh-usage-balance-settings .dsh-ub-prices td{text-align:left;padding:4px 8px;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(128,128,128,.15))}",
      ".dsh-usage-balance-settings .dsh-ub-prices .dsh-ub-model{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px}"
    ].join("");

    function injectCss() {
      if (typeof document === "undefined") return;
      if (document.querySelector("style[data-plugin-css=\"dsh-usage-balance-meter\"]") !== null) return;
      var tag = document.createElement("style");
      tag.dataset.plugin = "dsh-usage-balance-meter";
      tag.dataset.pluginCss = "dsh-usage-balance-meter";
      tag.textContent = CSS;
      document.head.appendChild(tag);
    }

    // ---------------------------------------------------------------------
    // Client plugin entry.
    // ---------------------------------------------------------------------
    var inject = ["slots", "locale", "settingsScope"];

    function apply(ctx) {
      ctx.effect(function () {
        return ctx.locale.register(NS, { zh, en });
      }, "dsh-usage-balance-meter: dictionaries");
      var t = ctx.locale.bind(NS);
      injectCss();

      var scope = ctx.settingsScope.bind({ namespace: "usage-balance-meter" });

      // One-line readout under the composer card (after the official stats line).
      ctx.slots.inject("conversation.composer.dock", function () {
        return ctx.slots.register({
          name: "conversation.composer.dock",
          id: "usage-balance-meter",
          order: 10,
          locale: NS,
          inject: function () { return { scope }; }
        }, UsageBalanceDock);
      });

      // Lightweight settings page.
      ctx.slots.inject("settings.section", function () {
        return ctx.slots.register({
          name: "settings.section",
          id: "usage-balance-meter",
          order: 50,
          label: function () { return t("settings.nav"); },
          locale: NS,
          inject: function () { return { scope }; }
        }, SettingsSection);
      });
    }

    exports.apply = apply;
    exports.inject = inject;
    exports.NS = NS;
    exports.zh = zh;
    exports.en = en;
    exports.UsageBalanceDock = UsageBalanceDock;
    exports.SettingsSection = SettingsSection;

    return module.exports;
  }
});
