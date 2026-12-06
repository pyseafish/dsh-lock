// dsh-lock — static checks on the built bundle and the client sources.
//
// These mirror scripts/check.mjs: the browser bundle must be a self-contained
// factory (no import/export statements, no build toolchain), must contain no
// debug leftovers, and must register the module id and the apply/inject hooks.
// The src/client/*.js files are concatenated into one closure by
// scripts/build-client.mjs, so they must not use import/export or JSX either.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";

const ROOT = new URL("../", import.meta.url);
const BUNDLE_URL = new URL("lib/client.js", ROOT);
const SRC_DIR = new URL("src/client/", ROOT);

const EXPECTED_SOURCES = [
  "prelude.js",
  "lock-core.js",
  "lock-engine.js",
  "i18n.js",
  "lock-overlay.js",
  "settings-page.js",
  "index.js",
];

function read(url) {
  return readFileSync(url, "utf8");
}

function listClientSources() {
  if (!existsSync(SRC_DIR)) return [];
  return readdirSync(SRC_DIR)
    .filter((name) => name.endsWith(".js"))
    .sort();
}

// Unambiguous JSX markers: closing tags and opening capitalized component tags.
const JSX_CLOSING = /<\/[A-Za-z][\w.-]*\s*>/;
const JSX_OPENING = /<[A-Z][A-Za-z0-9]*(\s|\/?>)/;
const MODULE_STATEMENT = /^[ \t]*(import|export)\s/m;

const hasBundle = existsSync(BUNDLE_URL);
const sourceNames = listClientSources();

if (!hasBundle) {
  test("bundle static checks", { skip: "lib/client.js has not been built yet (the Lead runs scripts/build-client.mjs)" }, () => {});
} else {
  const bundle = read(BUNDLE_URL);

  test("bundle registers the dsh-lock module id", () => {
    assert.match(bundle, /__ModuleLoader__\s*\.\s*load\s*\(/, "bundle must call window.__ModuleLoader__.load");
    assert.ok(bundle.includes('"dsh-lock"') || bundle.includes("'dsh-lock'"), "bundle must contain the module id 'dsh-lock'");
    assert.match(bundle, /id:\s*["']dsh-lock["']/, 'the loader entry must use id: "dsh-lock"');
  });

  test("bundle is a self-contained factory (no import/export)", () => {
    assert.ok(!MODULE_STATEMENT.test(bundle), "generated bundle must not contain import/export statements");
  });

  test("bundle has no debug leftovers", () => {
    assert.ok(!/\bTODO\b|\bFIXME\b/.test(bundle), "bundle must not contain TODO/FIXME markers");
    assert.ok(!/console\s*\.\s*log\s*\(/.test(bundle), "bundle must not use console.log");
  });

  test("bundle exports the apply/inject client hooks", () => {
    assert.match(bundle, /exports\s*\.\s*apply\s*=\s*apply/, "bundle must export apply");
    assert.match(bundle, /exports\s*\.\s*inject\s*=\s*inject/, "bundle must export inject");
    assert.ok(/\binject\s*=\s*\[/.test(bundle), "bundle must declare the inject array");
    for (const service of ["slots", "locale", "configForms"]) {
      assert.ok(bundle.includes('"' + service + '"'), "bundle must inject the " + service + " service");
    }
  });

  test("bundle contains the settings section and overlay mount points", () => {
    assert.match(bundle, /settings\.section/, "bundle must register the settings section");
    assert.match(bundle, /dsh-lock-overlay-root/, "bundle must mount the overlay container");
    assert.match(bundle, /dsh-lock-styles/, "bundle must inject its stylesheet");
  });

  test("bundle compiles as one script", () => {
    assert.doesNotThrow(() => new Function(bundle), "generated bundle must parse as one script");
  });

  test("all expected client sources exist", () => {
    for (const name of EXPECTED_SOURCES) {
      assert.ok(
        existsSync(new URL(name, SRC_DIR)),
        "missing src/client/" + name + " (lib/client.js was built from all sources)",
      );
    }
  });
}

if (sourceNames.length === 0) {
  test("client source static checks", { skip: "src/client/ has no sources yet" }, () => {});
} else {
  test("client sources contain no console.log, import/export or JSX", () => {
    for (const name of sourceNames) {
      const url = new URL(name, SRC_DIR);
      const source = read(url);
      const where = "src/client/" + name;
      assert.ok(!/console\s*\.\s*log\s*\(/.test(source), where + " must not use console.log");
      assert.ok(!MODULE_STATEMENT.test(source), where + " must not use import/export (concatenated bundle source)");
      assert.ok(!JSX_CLOSING.test(source), where + " must not contain JSX closing tags");
      assert.ok(!JSX_OPENING.test(source), where + " must not contain JSX component tags");
      assert.ok(!/\bTODO\b|\bFIXME\b/.test(source), where + " must not contain TODO/FIXME markers");
    }
  });

  test("client sources are plain ES2020 scripts", () => {
    for (const name of sourceNames) {
      const source = read(new URL(name, SRC_DIR));
      assert.doesNotThrow(() => new Function(source), "src/client/" + name + " must parse as a plain script");
    }
  });
}
