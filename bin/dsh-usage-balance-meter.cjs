#!/usr/bin/env node
/**
 * dsh-usage-balance-meter CLI.
 *
 *   dsh-usage-balance-meter setup             one-command install into the web profile
 *   dsh-usage-balance-meter setup --remove    clean uninstall
 *   dsh-usage-balance-meter help
 */
const { existsSync } = require("node:fs");
const { spawnSync } = require("node:child_process");
const { join } = require("node:path");

const [command, ...rest] = process.argv.slice(2);

if (command === "setup" || command === "install" || command === "remove" || command === "uninstall") {
  const setup = join(__dirname, "setup.cjs");
  const args = command === "remove" || command === "uninstall" ? ["--remove", ...rest] : rest;
  const result = spawnSync(process.execPath, [setup, ...args], { stdio: "inherit" });
  process.exit(result.status ?? 1);
}

console.log(`dsh-usage-balance-meter — official balance & session cost readout for DeepSeek Harness

Usage:
  dsh-usage-balance-meter setup               install the plugin into the web profile (one command)
  dsh-usage-balance-meter setup --profile web
  dsh-usage-balance-meter setup --source <dir>   install from a local folder (development)
  dsh-usage-balance-meter setup --remove      uninstall (patch row + package)
  dsh-usage-balance-meter help                show this help

See the package README for configuration and uninstall instructions.`);
