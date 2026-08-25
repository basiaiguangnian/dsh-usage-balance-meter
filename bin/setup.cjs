#!/usr/bin/env node
/**
 * One-command installer for dsh-usage-balance-meter.
 *
 *   npx dsh-usage-balance-meter setup            # install into the default web profile
 *   npx dsh-usage-balance-meter setup --profile web
 *   npx dsh-usage-balance-meter setup --source D:\path\to\package   # dev: install from a local folder
 *   npx dsh-usage-balance-meter setup --remove    # uninstall (patch row + package)
 *
 * What it does (idempotent, safe to re-run):
 *   1. Locate the dsh profile directory ($DSH_HOME/profiles/<name>, default
 *      ~/.dsh/profiles/web).
 *   2. Install this package into the profile via pnpm (enabling pnpm through
 *      corepack when it is missing) — the same operation `dsh plugin --profile
 *      <name> add dsh-usage-balance-meter` performs.
 *   3. Append the loader patch row to the profile's cordis.patch.yml exactly
 *      once (idempotent), preserving any existing rows and comments.
 *   4. Print the next step: restart `dsh web` and hard-refresh the browser.
 */
const { execFileSync } = require("node:child_process");
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const { normalizePatchContent, removeInsertBlock } = require("./patch-utils.cjs");

const PACKAGE_NAME = "dsh-usage-balance-meter";
const PLUGIN_ID = "usage-balance-meter";

function parseArgs(argv) {
  const args = { profile: "web", source: void 0, remove: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--profile") args.profile = argv[++i];
    else if (arg === "--source") args.source = argv[++i];
    else if (arg === "--remove" || arg === "--uninstall") args.remove = true;
    else if (arg === "--help" || arg === "-h") args.help = true;
  }
  return args;
}

function dshHome() {
  return process.env.DSH_HOME || join(homedir(), ".dsh");
}

function profileDir(name) {
  return join(dshHome(), "profiles", name);
}

/** Run a command, throwing with stderr on failure. */
function run(command, args, cwd) {
  try {
    return execFileSync(command, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
  } catch (error) {
    throw new Error(`${command} ${args.join(" ")} failed: ${error.stderr ?? error.message}`);
  }
}

/** Ensure pnpm is usable: prefer PATH, else corepack. Returns the command name. */
function pnpmCommand() {
  try {
    execFileSync("pnpm", ["--version"], { stdio: "ignore" });
    return "pnpm";
  } catch {
    // corepack shim
    return "corepack";
  }
}

/** The loader patch row block for this plugin. */
function patchRow() {
  return [
    "",
    "# dsh-usage-balance-meter: official balance + session cost (peak/off-peak) readout.",
    "# Installed by `npx dsh-usage-balance-meter setup`; remove with `--remove`.",
    "- insert:",
    "    - id: " + PLUGIN_ID,
    "      name: '" + PACKAGE_NAME + "'",
    "      config:",
    "        showBalance: true",
    "        showCost: true",
    "        showPeak: true",
    "        refreshInterval: 60",
    "        currency: auto",
    "        priceOverrides: {}"
  ].join("\n");
}

/** Idempotently append the loader patch row to cordis.patch.yml. */
function ensurePatchRow(dir) {
  const patchPath = join(dir, "cordis.patch.yml");
  const originalContent = existsSync(patchPath) ? readFileSync(patchPath, "utf8") : "";
  let content = normalizePatchContent(originalContent);
  if (content.includes("- id: " + PLUGIN_ID)) {
    if (content !== originalContent) writeFileSync(patchPath, content, "utf8");
    return false; // already installed; normalized an old malformed overlay if needed
  }
  const separator = content.length > 0 && !content.endsWith("\n") ? "\n" : "";
  writeFileSync(patchPath, content + separator + patchRow() + "\n", "utf8");
  return true;
}

/** Remove the patch row for this plugin from cordis.patch.yml. */
function removePatchRow(dir) {
  const patchPath = join(dir, "cordis.patch.yml");
  if (!existsSync(patchPath)) return false;
  const originalContent = readFileSync(patchPath, "utf8");
  const { changed, content } = removeInsertBlock(originalContent, PLUGIN_ID);
  if (!changed) return false;
  // An empty overlay parses as YAML null; keep the fresh-profile `[]` shape.
  const next = content.trim().length === 0 ? "[]\n" : normalizePatchContent(content);
  writeFileSync(patchPath, next, "utf8");
  return true;
}

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log(`dsh-usage-balance-meter setup — one-command install for the dsh-usage-balance-meter plugin

Usage:
  npx dsh-usage-balance-meter setup [--profile web] [--source <dir>]
  npx dsh-usage-balance-meter setup --remove

Steps performed (install):
  1. install this package into $DSH_HOME/profiles/<profile> via pnpm (corepack shim used when pnpm is absent)
  2. append the loader patch row to cordis.patch.yml (idempotent)
  3. remind you to restart dsh web

--remove performs the inverse: deletes the patch row and uninstalls the package.`);
  process.exit(0);
}

const dir = profileDir(args.profile);

if (args.remove) {
  if (!existsSync(dir)) {
    console.log(`profile "${args.profile}" not found at ${dir}; nothing to remove.`);
    process.exit(0);
  }
  const pnpm = pnpmCommand();
  const removed = removePatchRow(dir);
  console.log(removed ? "patch row removed from cordis.patch.yml" : "cordis.patch.yml had no row for this plugin");
  if (existsSync(join(dir, "package.json"))) {
    console.log(`uninstalling ${PACKAGE_NAME} from profile "${args.profile}" via ${pnpm}...`);
    const pnpmArgs = pnpm === "corepack" ? ["pnpm", "remove", PACKAGE_NAME] : ["remove", PACKAGE_NAME];
    try {
      run(pnpm, pnpmArgs, dir);
    } catch (error) {
      console.error(String(error.message));
    }
  }
  console.log("Done. Restart dsh web and hard-refresh the browser (Ctrl+Shift+R).");
  process.exit(0);
}

if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
if (!existsSync(join(dir, "package.json"))) {
  writeFileSync(join(dir, "package.json"), JSON.stringify({
    name: `dsh-profile-${args.profile}`,
    private: true,
    dependencies: {},
    dsh: { profile: { bundles: ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app"] } }
  }, null, 2) + "\n", "utf8");
}

const pnpm = pnpmCommand();
const target = args.source || PACKAGE_NAME;
console.log(`installing ${target} into profile "${args.profile}" (${dir}) via ${pnpm}...`);
const pnpmArgs = pnpm === "corepack" ? ["pnpm", "add", target] : ["add", target];
run(pnpm, pnpmArgs, dir);

const added = ensurePatchRow(dir);
console.log(added ? "patch row added to cordis.patch.yml" : "cordis.patch.yml already configured (no change)");
console.log("");
console.log("Done. Restart dsh web and hard-refresh the browser (Ctrl+Shift+R):");
console.log("  npx @deepseek-ai/dsh web");
