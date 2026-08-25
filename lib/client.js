window.__ModuleLoader__.load({
  id: "dsh-usage-balance-meter",
  factory: (require) => {
    "use strict";
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    // ---- react interop (same pattern as the official client bundles) ----
    var __getOwnPropNames = Object.getOwnPropertyNames;
    var __hasOwnProp = Object.prototype.hasOwnProperty;
    var __defProp = Object.defineProperty;
    var __copyProps = (to, from, except) => {
      for (var key of __getOwnPropNames(from)) {
        if (!__hasOwnProp.call(to, key) && key !== except) {
          __defProp(to, key, { get: () => from[key], enumerable: true });
        }
      }
      return to;
    };
    var __toESM = (mod) => {
      if (mod && mod.__esModule) return mod;
      var target = {};
      __copyProps(target, mod, "default");
      __defProp(target, "default", { value: mod, enumerable: true });
      return target;
    };
    var React = __toESM(require("react"));

    // ---------------------------------------------------------------------
    // Locale: the plugin-owned namespace (unique, no clash with official NS).
    // ---------------------------------------------------------------------
    var NS = "usageBalanceMeter";

    /** Simplified Chinese dictionary (the key-set source of truth). */
    var zh = {
      "dock.balance": "余额 {amount}",
      "dock.balanceFailed": "余额获取失败",
      "dock.balanceUnconfigured": "未配置密钥",
      "dock.cost": "费用 {amount}",
      "dock.tokens": "in {input} · out {output}",
      "dock.peak": "高峰时段",
      "dock.offPeak": "空闲时段",
      "dock.tip": "官方余额 · 本会话费用估算（按官方峰谷价，以官方账单为准）",
      "settings.nav": "费用与余额",
      "settings.title": "费用与余额显示",
      "settings.description": "输入框下方一行显示：官方账户余额 ｜ 本会话费用估算（官方峰谷价）｜ 当前峰谷时段。密钥只在电脑端（主机侧），不会进入浏览器。",
      "settings.show.title": "显示开关",
      "settings.show.balance": "显示余额",
      "settings.show.cost": "显示会话费用与 token 用量",
      "settings.show.peak": "显示峰谷标签",
      "settings.refresh.title": "余额刷新间隔",
      "settings.refresh.seconds": "秒（10–3600，默认 60）",
      "settings.currency.title": "币种",
      "settings.currency.auto": "跟随界面（→ CNY）",
      "settings.currency.cny": "CNY（人民币）",
      "settings.currency.usd": "USD（美元，固定汇率约 1 CNY ≈ 0.14 USD，仅费用换算）",
      "settings.currency.balanceNote": "余额始终按官方接口原币种（CNY）显示",
      "settings.prices.title": "价格覆盖（元 / 百万 tokens，填峰值价，空闲自动为一半）",
      "settings.prices.model": "模型",
      "settings.prices.cacheRead": "输入·缓存命中",
      "settings.prices.input": "输入·未命中",
      "settings.prices.output": "输出",
      "settings.prices.hint": "留空使用内置官方价表；官方调价后请在此覆盖。",
      "settings.prices.placeholder": "内置 {value}"
    };

    /** English dictionary, checked complete against the zh key set. */
    var en = {
      "dock.balance": "{amount}",
      "dock.balanceFailed": "Balance unavailable",
      "dock.balanceUnconfigured": "No API key configured",
      "dock.cost": "Cost {amount}",
      "dock.tokens": "in {input} · out {output}",
      "dock.peak": "Peak hours",
      "dock.offPeak": "Off-peak",
      "dock.tip": "Official balance · this-session cost estimate (official peak/off-peak pricing; the official bill wins)",
      "settings.nav": "Balance & cost",
      "settings.title": "Balance & session cost",
      "settings.description": "One line under the composer: official account balance | this-session cost estimate (official peak/off-peak pricing) | current peak/off-peak window. The API key stays on the host side and never enters the browser.",
      "settings.show.title": "Display toggles",
      "settings.show.balance": "Show balance",
      "settings.show.cost": "Show session cost & token usage",
      "settings.show.peak": "Show peak/off-peak label",
      "settings.refresh.title": "Balance refresh interval",
      "settings.refresh.seconds": "seconds (10–3600, default 60)",
      "settings.currency.title": "Currency",
      "settings.currency.auto": "Follow the UI (→ CNY)",
      "settings.currency.cny": "CNY",
      "settings.currency.usd": "USD (fixed approx. 1 CNY ≈ 0.14 USD; cost display only)",
      "settings.currency.balanceNote": "The balance always shows in the API's native currency (CNY)",
      "settings.prices.title": "Price overrides (CNY per 1M tokens; peak values, off-peak is half automatically)",
      "settings.prices.model": "Model",
      "settings.prices.cacheRead": "Input (cache hit)",
      "settings.prices.input": "Input (no cache)",
      "settings.prices.output": "Output",
      "settings.prices.hint": "Leave empty to use the built-in official price table; override here when DeepSeek changes pricing.",
      "settings.prices.placeholder": "built-in {value}"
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
    // The composer dock readout: 余额 ｜ 会话费用 ｜ token 用量 ｜ 峰谷标签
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

      var groups = [];
      var peak = value !== void 0 && value.peakState !== void 0 && typeof value.peakState.peak === "boolean"
        ? value.peakState.peak
        : isPeak(now[0]);
      if (showBalance && value !== void 0 && value.balance !== null && value.balance !== void 0) {
        if (value.balance.status === "ok") {
          groups.push(t("dock.balance", { amount: formatCurrency(value.balance.total, value.balance.currency) }));
        } else if (value.balance.status === "failed") {
          groups.push(t("dock.balanceFailed"));
        } else if (value.balance.status === "missing-key") {
          groups.push(t("dock.balanceUnconfigured"));
        }
        // "loading" renders nothing yet (the next projection emission carries it).
      }
      if (showCost && value !== void 0) {
        if (value.totalCost > 0) {
          groups.push(t("dock.cost", { amount: formatCurrency(value.totalCost, value.currency) }));
        }
        var billedIn = usage !== void 0
          ? (usage.uncachedInputTokens ?? 0) + (usage.cacheReadTokens ?? 0) + (usage.cacheWriteTokens ?? 0)
          : (value.tokens?.uncachedInputTokens ?? 0) + (value.tokens?.cacheReadTokens ?? 0) + (value.tokens?.cacheWriteTokens ?? 0);
        var output = usage !== void 0 ? (usage.outputTokens ?? 0) : (value.tokens?.outputTokens ?? 0);
        if (billedIn > 0 || output > 0) {
          groups.push(t("dock.tokens", { input: formatTokens(billedIn), output: formatTokens(output) }));
        }
      }
      if (showPeak) {
        groups.push(t(peak ? "dock.peak" : "dock.offPeak"));
      }
      if (groups.length === 0) return null;

      return React.default.createElement(
        "span",
        {
          className: "dsh-usage-balance-dock",
          title: t("dock.tip"),
          "data-peak": peak ? "true" : void 0
        },
        groups.map(function (group, index) {
          return React.default.createElement(
            React.default.Fragment,
            { key: index },
            index > 0 ? React.default.createElement("span", { className: "dsh-usage-balance-sep", "aria-hidden": true }, " | ") : null,
            React.default.createElement("span", null, group)
          );
        })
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

      // Price override drafts: strings per field; "" = use built-in.
      var priceDrafts = React.useState(function () { return draftFromOverrides(value.priceOverrides); });
      var setPriceDrafts = priceDrafts[1];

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

      function setToggle(field, checked) {
        scope.set(field, checked).catch(function () {});
      }

      var models = Object.keys(BUILTIN_MODELS);

      return React.default.createElement(
        "div",
        { className: "dsh-usage-balance-settings" },
        React.default.createElement("h2", null, t("settings.title")),
        React.default.createElement("p", { className: "dsh-ub-desc" }, t("settings.description")),

        React.default.createElement("fieldset", { className: "dsh-ub-group" },
          React.default.createElement("legend", null, t("settings.show.title")),
          React.default.createElement("label", { className: "dsh-ub-row" },
            React.default.createElement("input", { type: "checkbox", checked: value.showBalance !== false, disabled: !writable, onChange: function (event) { setToggle("showBalance", event.target.checked); } }),
            React.default.createElement("span", null, t("settings.show.balance"))
          ),
          React.default.createElement("label", { className: "dsh-ub-row" },
            React.default.createElement("input", { type: "checkbox", checked: value.showCost !== false, disabled: !writable, onChange: function (event) { setToggle("showCost", event.target.checked); } }),
            React.default.createElement("span", null, t("settings.show.cost"))
          ),
          React.default.createElement("label", { className: "dsh-ub-row" },
            React.default.createElement("input", { type: "checkbox", checked: value.showPeak !== false, disabled: !writable, onChange: function (event) { setToggle("showPeak", event.target.checked); } }),
            React.default.createElement("span", null, t("settings.show.peak"))
          )
        ),

        React.default.createElement("div", { className: "dsh-ub-group" },
          React.default.createElement("div", { className: "dsh-ub-label" }, t("settings.refresh.title")),
          React.default.createElement("div", { className: "dsh-ub-row-inline" },
            React.default.createElement("input", {
              type: "number", min: 10, max: 3600, value: refresh[0], disabled: !writable,
              onChange: function (event) { setRefreshInterval(event.target.value); }
            }),
            React.default.createElement("span", { className: "dsh-ub-hint" }, t("settings.refresh.seconds"))
          )
        ),

        React.default.createElement("div", { className: "dsh-ub-group" },
          React.default.createElement("div", { className: "dsh-ub-label" }, t("settings.currency.title")),
          React.default.createElement("select", { value: currency[0], disabled: !writable, onChange: function (event) { setCurrency(event.target.value); } },
            React.default.createElement("option", { value: "auto" }, t("settings.currency.auto")),
            React.default.createElement("option", { value: "CNY" }, t("settings.currency.cny")),
            React.default.createElement("option", { value: "USD" }, t("settings.currency.usd"))
          ),
          React.default.createElement("div", { className: "dsh-ub-hint" }, t("settings.currency.balanceNote"))
        ),

        React.default.createElement("div", { className: "dsh-ub-group" },
          React.default.createElement("div", { className: "dsh-ub-label" }, t("settings.prices.title")),
          React.default.createElement("table", { className: "dsh-ub-prices" },
            React.default.createElement("thead", null,
              React.default.createElement("tr", null,
                React.default.createElement("th", null, t("settings.prices.model")),
                React.default.createElement("th", null, t("settings.prices.cacheRead")),
                React.default.createElement("th", null, t("settings.prices.input")),
                React.default.createElement("th", null, t("settings.prices.output"))
              )
            ),
            React.default.createElement("tbody", null,
              models.map(function (model) {
                var builtin = BUILTIN_MODELS[model];
                var draft = priceDrafts[0][model] ?? { cacheReadPerM: "", inputPerM: "", outputPerM: "" };
                return React.default.createElement("tr", { key: model },
                  React.default.createElement("td", { className: "dsh-ub-model" }, model),
                  React.default.createElement("td", null,
                    React.default.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.cacheReadPerM, disabled: !writable,
                      placeholder: t("settings.prices.placeholder", { value: String(builtin.cacheReadPerM) }),
                      onChange: function (event) { setNumberField(model, "cacheReadPerM", event.target.value); }
                    })
                  ),
                  React.default.createElement("td", null,
                    React.default.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.inputPerM, disabled: !writable,
                      placeholder: t("settings.prices.placeholder", { value: String(builtin.inputPerM) }),
                      onChange: function (event) { setNumberField(model, "inputPerM", event.target.value); }
                    })
                  ),
                  React.default.createElement("td", null,
                    React.default.createElement("input", {
                      type: "text", inputMode: "decimal", value: draft.outputPerM, disabled: !writable,
                      placeholder: t("settings.prices.placeholder", { value: String(builtin.outputPerM) }),
                      onChange: function (event) { setNumberField(model, "outputPerM", event.target.value); }
                    })
                  )
                );
              })
            )
          ),
          React.default.createElement("div", { className: "dsh-ub-hint" }, t("settings.prices.hint"))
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
      ".dsh-usage-balance-dock{display:inline-flex;align-items:center;gap:2px;white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,inherit)}",
      ".dsh-usage-balance-dock .dsh-usage-balance-sep{opacity:.5;margin:0 4px}",
      ".dsh-usage-balance-dock[data-peak=\"true\"]{color:var(--dsw-alias-label-primary,#e5a50a)}",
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
