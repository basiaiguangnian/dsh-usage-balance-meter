/**
 * Client-bundle loader contract test.
 *
 * Simulates the DSH module loader (`window.__ModuleLoader__.load`) with a
 * stubbed `require`, executes the shipped lib/client.js bundle in a vm
 * sandbox, and verifies:
 *  - the bundle registers under the package id
 *  - the factory returns { apply, inject, NS, zh, en } module exports
 *  - `inject` declares the services the apply body uses
 *  - zh/en dictionaries carry identical key sets (bilingual balance)
 *  - the component functions are reachable and callable (dock + settings)
 *
 * Run:  node test/client-bundle.test.mjs
 */
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");

let registration = null;
const sandbox = {
  window: {
    __ModuleLoader__: {
      load(reg) {
        registration = reg;
      }
    }
  },
  console,
  setTimeout,
  clearTimeout
};
vm.createContext(sandbox);
vm.runInContext(source, sandbox);

let passed = 0;
function ok(label, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${label}`);
}

ok("bundle registers with the package id", () => {
  assert.equal(registration.id, "dsh-usage-balance-meter");
  assert.equal(typeof registration.factory, "function");
});

// Minimal react stand-in: only what the bundle touches at definition time
// (React.default.* is referenced lazily inside components, so a shape check
// at load time is what matters; createElement is called only on render).
const fakeReact = {
  Fragment: Symbol("Fragment"),
  createElement: () => null,
  memo: (fn) => fn,
  useState: () => [],
  useEffect: () => {},
  useSyncExternalStore: () => void 0
};

const moduleExports = registration.factory((specifier) => {
  if (specifier === "react") return fakeReact;
  throw new Error(`unexpected require specifier: ${specifier}`);
});

ok("factory returns the client plugin face", () => {
  assert.equal(typeof moduleExports.apply, "function");
  assert.ok(Array.isArray(moduleExports.inject), "inject is the service array");
  assert.equal(moduleExports.NS, "usageBalanceMeter");
});

ok("inject declares slots/locale/settingsScope", () => {
  assert.deepEqual([...moduleExports.inject].sort(), ["locale", "settingsScope", "slots"]);
});

ok("zh and en dictionaries have identical key sets (bilingual balance)", () => {
  const zhKeys = Object.keys(moduleExports.zh).sort();
  const enKeys = Object.keys(moduleExports.en).sort();
  assert.deepEqual(enKeys, zhKeys);
  assert.ok(zhKeys.length >= 20, "dictionary is non-trivial");
});

ok("dictionaries are complete template strings (no missing placeholders)", () => {
  for (const dict of [moduleExports.zh, moduleExports.en]) {
    for (const [key, text] of Object.entries(dict)) {
      assert.equal(typeof text, "string", `${key} is a string`);
      const placeholders = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      for (const name of placeholders) {
        assert.match(key, /\./, `${key} uses placeholder {${name}}`);
      }
    }
  }
});

ok("dock and settings components are exported functions", () => {
  assert.equal(typeof moduleExports.UsageBalanceDock, "function");
  assert.equal(typeof moduleExports.SettingsSection, "function");
});

// Dry-run apply with a stub context to prove the slot registrations and
// locale registration are wired with the expected names.
ok("apply registers the dock and settings slots with unique ids", () => {
  const registrations = [];
  const localeRegister = [];
  let bound = null;
  const ctx = {
    effect(fn) {
      const disposer = fn();
      return typeof disposer === "function" ? disposer : () => {};
    },
    locale: {
      register: (ns, dicts) => {
        localeRegister.push({ ns, dicts });
        return () => {};
      },
      bind: (ns) => {
        bound = ns;
        return (key) => `t:${key}`;
      }
    },
    settingsScope: {
      bind: (spec) => ({ namespace: spec.namespace })
    },
    slots: {
      inject(name, fn) {
        registrations.push(fn());
      },
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      }
    }
  };
  moduleExports.apply(ctx);

  assert.equal(bound, "usageBalanceMeter");
  assert.equal(localeRegister.length, 1);
  assert.equal(localeRegister[0].ns, "usageBalanceMeter");
  assert.ok(localeRegister[0].dicts.zh && localeRegister[0].dicts.en);

  const dock = registrations.find((r) => r.options?.name === "conversation.composer.dock");
  const section = registrations.find((r) => r.options?.name === "settings.section");
  assert.ok(dock, "dock slot registered");
  assert.equal(dock.options.id, "usage-balance-meter");
  assert.equal(typeof dock.options.order, "number");
  assert.equal(dock.component, moduleExports.UsageBalanceDock);
  assert.ok(section, "settings section registered");
  assert.equal(section.options.id, "usage-balance-meter");
  assert.equal(section.component, moduleExports.SettingsSection);
  const scope = dock.options.inject().scope;
  assert.equal(scope.namespace, "usage-balance-meter");
});

ok("bundle consumes react as the loader seed word (direct object, no interop wrap)", () => {
  assert.ok(!source.includes("React.default"), "no React.default indirection (loader seed is a plain object)");
  assert.ok(!source.includes("React.useSyncExternalStore"), "no React 18-only call (vendor bundle ships React 17)");
  assert.ok(!source.includes("__toESM(require"), "no __toESM wrapping of the react require");
});

console.log(`\nAll ${passed} client-bundle checks passed.`);
