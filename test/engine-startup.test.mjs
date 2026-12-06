// dsh-lock — regression tests for the startup-lock evaluation race.
//
// Bug this file pins down (live E2E, fixed in src/client/lock-engine.js):
//   LockEngine.start() used to run before the config form was ready, so it saw
//   the default globalLock=false. _onFormChanged() then only re-ran
//   _evaluateLocks() (schedule/target), never the startup check — so with
//   globalLock=true + a global password, reloading the page showed no lock
//   screen. The fix adds this._startupEvaluated: start() sets it when the
//   snapshot is already ready, and _onFormChanged() runs _evaluateStartup()
//   once when the form first becomes ready.
//
// Loads src/client/lock-core.js and src/client/lock-engine.js standalone via
// new Function(...), like the browser bundle does, with a fake config form we
// can flip from {status:'loading', value:null} to a ready snapshot.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { pbkdf2Sync } from "node:crypto";

const CORE_URL = new URL("../src/client/lock-core.js", import.meta.url);
const ENGINE_URL = new URL("../src/client/lock-engine.js", import.meta.url);

const PASSWORD = "correct horse battery staple";
const SALT = "00112233445566778899aabbccddeeff";
const ITERATIONS = 210000;
// Real PBKDF2-SHA256 vector, computed independently with node:crypto.
const HASH = pbkdf2Sync(PASSWORD, Buffer.from(SALT, "hex"), ITERATIONS, 32, "sha256").toString("hex");

function loadEngineClass() {
  const coreSource = readFileSync(CORE_URL, "utf8");
  const core = new Function(coreSource + "\n;return globalThis.__DSH_LOCK_CORE__;")();
  assert.equal(typeof core, "object", "lock-core.js must expose globalThis.__DSH_LOCK_CORE__");
  const engineSource = readFileSync(ENGINE_URL, "utf8");
  const Engine = new Function(engineSource + "\n;return LockEngine;")();
  assert.equal(typeof Engine, "function", "lock-engine.js must define the LockEngine class");
  return Engine;
}

/** A full settings object (defaults + overrides) as the config form value. */
function settings(overrides) {
  return Object.assign(
    {
      enabled: true,
      globalLock: false,
      globalHash: "",
      globalSalt: "",
      workspaceLock: false,
      sessionLock: false,
      targets: "{}",
      autoLockMinutes: 0,
      scheduleEnabled: false,
      scheduleStart: "22:00",
      scheduleEnd: "07:00",
      allowRemoteWhileLocked: true,
      blurRadius: 18,
      hideContentWhileLocked: false,
      lockState: "{}"
    },
    overrides || {}
  );
}

/** Minimal config form: getSnapshot/subscribe plus a switch to flip readiness. */
function makeForm(initialSnapshot) {
  let snapshot = initialSnapshot || { status: "loading", value: null };
  const listeners = new Set();
  const writes = [];
  const form = {
    getSnapshot() {
      return snapshot;
    },
    subscribe(listener) {
      if (typeof listener !== "function") return function () {};
      listeners.add(listener);
      return function () {
        listeners.delete(listener);
      };
    },
    set(field, value) {
      writes.push({ field: field, value: value });
      return Promise.resolve(true);
    },
    unset(field) {
      writes.push({ field: field, value: undefined });
      return Promise.resolve(true);
    },
    writable: true
  };
  return {
    form: form,
    writes: writes,
    notify() {
      for (const listener of Array.from(listeners)) listener();
    },
    ready(value) {
      snapshot = { status: "ready", value: value };
      this.notify();
    },
    loading() {
      snapshot = { status: "loading", value: null };
      this.notify();
    }
  };
}

const hasSources = existsSync(CORE_URL) && existsSync(ENGINE_URL);

if (!hasSources) {
  test("lock engine startup tests", { skip: "src/client sources have not been written yet" }, () => {});
} else {
  const Engine = loadEngineClass();
  const withPassword = settings({ globalLock: true, globalHash: HASH, globalSalt: SALT });

  test("start() before the form is ready, then ready+notify locks with reason 'startup'", async () => {
    const harness = makeForm({ status: "loading", value: null });
    const engine = new Engine(null, harness.form);
    try {
      await engine.start();
      const before = engine.getState();
      assert.equal(before.ready, false, "engine must know the form is not ready yet");
      assert.equal(before.locked, false, "nothing to lock before settings exist");

      harness.ready(withPassword);

      const state = engine.getState();
      assert.equal(state.ready, true, "form became ready");
      assert.equal(state.locked, true, "startup lock must fire when the form becomes ready");
      assert.equal(state.reason, "startup");
      assert.equal(state.scope, "global");
      assert.equal(state.targetId, null);
      assert.equal(state.error, null);
    } finally {
      engine.dispose();
    }
  });

  test("start() with the form ready locks once (no double evaluation)", async () => {
    const harness = makeForm({ status: "ready", value: withPassword });
    const engine = new Engine(null, harness.form);
    const events = [];
    engine.subscribe(function (state) {
      events.push(state);
    });
    try {
      await engine.start();
      assert.equal(engine.getState().locked, true, "startup lock must fire on start()");
      assert.equal(engine.getState().reason, "startup");

      // A late/duplicate notification must not evaluate startup again.
      harness.notify();
      const state = engine.getState();
      assert.equal(state.locked, true);
      assert.equal(state.reason, "startup");
      const lockedEvents = events.filter(function (event) {
        return event && event.locked === true;
      });
      assert.equal(lockedEvents.length, 1, "startup must be evaluated exactly once");
    } finally {
      engine.dispose();
    }
  });

  test("form ready but globalLock=false does not lock", async () => {
    const harness = makeForm({ status: "ready", value: settings({ globalHash: HASH, globalSalt: SALT }) });
    const engine = new Engine(null, harness.form);
    try {
      await engine.start();
      const state = engine.getState();
      assert.equal(state.ready, true);
      assert.equal(state.locked, false, "globalLock is off, so no startup lock");
      assert.equal(state.reason, null);
      harness.notify();
      assert.equal(engine.getState().locked, false);
    } finally {
      engine.dispose();
    }
  });

  test("after the first evaluation, unlocking persists across notifications until the next start", async () => {
    const harness = makeForm({ status: "ready", value: withPassword });
    const engine = new Engine(null, harness.form);
    try {
      await engine.start();
      assert.equal(engine.getState().locked, true);

      const result = await engine.tryUnlock(PASSWORD);
      assert.deepEqual(result, { ok: true });
      assert.equal(engine.getState().locked, false, "correct password unlocks");

      // Flip settings again after the unlock: the startup check already ran.
      harness.ready(settings({ globalLock: false, globalHash: HASH, globalSalt: SALT }));
      assert.equal(engine.getState().locked, false);
      harness.ready(settings({ globalLock: true, globalHash: HASH, globalSalt: SALT }));
      assert.equal(engine.getState().locked, false, "a later notification must not re-lock after unlock");
    } finally {
      engine.dispose();
    }

    // A fresh start (reload) evaluates startup again and locks.
    const next = new Engine(null, harness.form);
    try {
      await next.start();
      assert.equal(next.getState().locked, true, "next start() must lock again");
      assert.equal(next.getState().reason, "startup");
      assert.equal(next.getState().scope, "global");
    } finally {
      next.dispose();
    }
  });
}
