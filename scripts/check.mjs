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


// --- cross-file consistency checks (sources, not the generated bundle) --------
const srcDir = join(root, "src/client");
const sourceNames = ["prelude.js", "lock-core.js", "lock-engine.js", "i18n.js", "lock-overlay.js", "settings-page.js", "index.js"];
const sources = {};
for (const name of sourceNames) sources[name] = readFileSync(join(srcDir, name), "utf8");

// 1. i18n: en and zh must define exactly the same keys.
const i18n = sources["i18n.js"];
const enStart = i18n.indexOf("\n  en: {");
const zhStart = i18n.indexOf("\n  zh: {");
check(enStart >= 0 && zhStart > enStart, "i18n.js must define en and zh dictionaries");
if (enStart >= 0 && zhStart > enStart) {
  const dictKeys = (block) => new Set([...block.matchAll(/^\s+([a-zA-Z_][\w]*)\s*:/gm)].map((m) => m[1]));
  const en = dictKeys(i18n.slice(enStart, zhStart));
  const zh = dictKeys(i18n.slice(zhStart));
  const onlyEn = [...en].filter((k) => k !== "en" && k !== "zh" && !zh.has(k));
  const onlyZh = [...zh].filter((k) => k !== "en" && k !== "zh" && !en.has(k));
  check(onlyEn.length === 0, "i18n keys missing in zh: " + onlyEn.join(", "));
  check(onlyZh.length === 0, "i18n keys missing in en: " + onlyZh.join(", "));
  // 2. every literal t("key") in the UI sources must exist in both dictionaries.
  const used = new Set();
  for (const name of ["lock-overlay.js", "settings-page.js", "index.js", "i18n.js"]) {
    for (const match of sources[name].matchAll(/\bt\(\s*["']([\w.]+)["']/g)) used.add(match[1]);
  }
  const missingEn = [...used].filter((k) => !en.has(k));
  const missingZh = [...used].filter((k) => !zh.has(k));
  check(missingEn.length === 0, "t() keys missing in en: " + missingEn.join(", "));
  check(missingZh.length === 0, "t() keys missing in zh: " + missingZh.join(", "));
}

// 3. every engine.<method>() call in UI sources must exist on LockEngine.
const engineSource = sources["lock-engine.js"];
const defined = new Set();
for (const match of engineSource.matchAll(/^\s{2}(?:async\s+)?([a-zA-Z_][\w]*)\s*\([^)]*\)\s*\{/gm)) defined.add(match[1]);
const called = new Set();
for (const name of ["lock-overlay.js", "settings-page.js", "index.js"]) {
  for (const match of sources[name].matchAll(/\bengine\.([a-zA-Z_][\w]*)\s*\(/g)) called.add(match[1]);
}
const undocumented = [...called].filter((m) => !defined.has(m));
check(undocumented.length === 0, "engine methods called but not defined: " + undocumented.join(", "));

if (failures.length) {
  for (const failure of failures) console.error("FAIL " + failure);
  process.exit(1);
}
console.log("dsh-lock: bundle checks passed (" + (bundle.length / 1024).toFixed(1) + " KB)");
