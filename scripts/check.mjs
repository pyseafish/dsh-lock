#!/usr/bin/env node
// Static checks for the built browser bundle. Fast, dependency-free.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const bundle = readFileSync(join(root, "lib/client.js"), "utf8");

const failures = [];
const check = (ok, message) => { if (!ok) failures.push(message); };

check(bundle.includes("__ModuleLoader__.load"), "bundle must call window.__ModuleLoader__.load");
check(/id:\s*"dsh-lock"/.test(bundle), 'module id must be "dsh-lock"');
check(/exports\.apply\s*=\s*apply/.test(bundle), "bundle must export apply");
check(/exports\.inject\s*=\s*inject/.test(bundle), "bundle must export inject");
check(!/^\s*(import|export)\s/m.test(bundle), "generated bundle must not contain import/export statements");
check(!/console\.log\(/.test(bundle), "bundle must not use console.log");
check(!/TODO|FIXME/.test(bundle), "bundle must not contain TODO/FIXME markers");
check(/settings\.section/.test(bundle), "bundle must register the settings section");
check(/dsh-lock-overlay-root/.test(bundle), "bundle must mount the overlay container");

try {
  new Function(bundle);
} catch (error) {
  failures.push("bundle does not compile: " + error.message);
}

if (failures.length) {
  for (const failure of failures) console.error("FAIL " + failure);
  process.exit(1);
}
console.log("dsh-lock: bundle checks passed (" + (bundle.length / 1024).toFixed(1) + " KB)");
