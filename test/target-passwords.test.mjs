// dsh-lock — v2 tests: per-workspace/session passwords and the global-password reuse mode.
//
// Pins down two behaviours that were added after the first release:
//   1. a target entry can be "useGlobal: true" (no salt/hash of its own); it is
//      protected while a global password exists and unlocks with that password,
//      and it stops being protected when the global password is removed;
//   2. unlocking a global lock must remember every protected target
//      (_rememberGlobalUnlock), otherwise the form notification triggered by the
//      lockState write immediately pops a second, target-scoped lock screen.
//
// Loads src/client/lock-core.js and src/client/lock-engine.js standalone via
// new Function(...), with a mutable fake config form and fake sessions/workspaces
// stores (the §4.5 client services).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { pbkdf2Sync } from "node:crypto";

const CORE_URL = new URL("../src/client/lock-core.js", import.meta.url);
const ENGINE_URL = new URL("../src/client/lock-engine.js", import.meta.url);

const PASSWORD = "correct horse battery staple";
const SALT = "00112233445566778899aabbccddeeff";
const ITERATIONS = 210000;
const HASH = pbkdf2Sync(PASSWORD, Buffer.from(SALT, "hex"), ITERATIONS, 32, "sha256").toString("hex");

// A second, unrelated hex pair: enough for parseTargets (which only validates
// that a non-useGlobal entry carries hex salt+hash), not a real hash.
const OWN_SALT = "aabbccddeeff00112233445566778899";
const OWN_HASH = "deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef";

const WORKSPACE_ID = "ws_1";
const SESSION_ID = "sess_1";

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
      workspaceLock: true,
      sessionLock: true,
      targets: "{}",
      autoLockMinutes: 0,
      scheduleEnabled: false,
      scheduleStart: "22:00",
      scheduleEnd: "07:00",
      allowRemoteWhileLocked: true,
      blurRadius: 18,
      hideContentWhileLocked: false,
      lockState: "{}",
    },
    overrides || {},
  );
}

/**
 * Mutable config form: set() writes into the snapshot and notifies, so the
 * engine observes its own writes exactly like the real config form.
 */
function makeForm(initialValue) {
  let snapshot = { status: "ready", value: Object.assign({}, initialValue) };
  const listeners = new Set();
  const writes = [];
  function notify() {
    for (const listener of Array.from(listeners)) {
      try {
        listener();
      } catch (error) {
        // a broken subscriber must not break the form
      }
    }
  }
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
      writes.push({ field, value });
      snapshot = { status: "ready", value: Object.assign({}, snapshot.value, { [field]: value }) };
      notify();
      return Promise.resolve(true);
    },
    unset(field) {
      writes.push({ field, value: undefined });
      const next = Object.assign({}, snapshot.value);
      delete next[field];
      snapshot = { status: "ready", value: next };
      notify();
      return Promise.resolve(true);
    },
    writable: true,
  };
  return {
    form,
    writes,
    notify,
    value() {
      return snapshot.value;
    },
  };
}

function makeStore(getSnapshot) {
  return {
    getSnapshot,
    subscribe() {
      return function () {};
    },
  };
}

/** Fake §4.5 services: one main-view session inside one workspace. */
function makeServices(options) {
  const opts = options || {};
  const sessionId = opts.sessionId || SESSION_ID;
  const workspaceId = opts.workspaceId || WORKSPACE_ID;
  return {
    sessions: {
      list: makeStore(function () {
        return {
          phase: "ready",
          ids: [sessionId],
          byId: {
            [sessionId]: { id: sessionId, title: "Release work", retainedBy: { mainView: 1 } },
          },
        };
      }),
    },
    workspaces: {
      list: makeStore(function () {
        return {
          phase: "ready",
          workspaces: [
            { workspaceId, sessionIds: [sessionId], path: "F:\\work\\demo" },
          ],
        };
      }),
    },
  };
}

function targetMap(entries) {
  const map = {};
  for (const entry of entries) {
    const kind = entry.kind;
    const id = entry.id;
    map[kind + ":" + id] = Object.assign({ kind, id, createdAt: 1 }, entry);
  }
  return JSON.stringify(map);
}

async function createEngine(valueOverrides, services, options) {
  const Engine = loadEngineClass();
  const harness = makeForm(settings(valueOverrides));
  const engine = new Engine(null, harness.form);
  if (services !== null) engine.attachTargetServices(services || makeServices());
  await engine.start();
  void options;
  return { engine, harness };
}

const hasSources = existsSync(CORE_URL) && existsSync(ENGINE_URL);

if (!hasSources) {
  test("target password engine tests", { skip: "src/client sources have not been written yet" }, () => {});
} else {
  test("setTargetGlobalPassword without a global password fails with 'global-password-missing'", async () => {
    const { engine, harness } = await createEngine({}, null);
    try {
      const before = engine.getState();
      assert.equal(before.hasGlobalPassword, false);

      const ok = await engine.setTargetGlobalPassword("workspace", WORKSPACE_ID, "demo");
      assert.equal(ok, false, "no global password => no useGlobal target");
      assert.equal(engine.getState().error, "global-password-missing");
      assert.equal(engine.getState().hasGlobalPassword, false);
      assert.deepEqual(engine.getState().targets, {}, "nothing may be written to targets");

      const targetWrites = harness.writes.filter((write) => write.field === "targets");
      assert.equal(targetWrites.length, 0, "the form targets field must stay untouched");
    } finally {
      engine.dispose();
    }
  });

  test("setTargetGlobalPassword after setGlobalPassword writes a useGlobal entry and keeps it unlocked", async () => {
    const { engine, harness } = await createEngine({}, makeServices());
    try {
      const setOk = await engine.setGlobalPassword(PASSWORD);
      assert.equal(setOk, true);
      assert.equal(engine.getState().hasGlobalPassword, true);
      assert.equal(engine.getState().error, null);

      const ok = await engine.setTargetGlobalPassword("workspace", WORKSPACE_ID, "demo");
      assert.equal(ok, true, "a global password exists, so a useGlobal target can be written");

      const entry = engine.getState().targets["workspace:" + WORKSPACE_ID];
      assert.ok(entry, "the target entry must be visible on the engine state");
      assert.equal(entry.kind, "workspace");
      assert.equal(entry.id, WORKSPACE_ID);
      assert.equal(entry.useGlobal, true);
      assert.equal(entry.salt, "");
      assert.equal(entry.hash, "");
      assert.equal(entry.label, "demo");

      // Persisted form value: same entry shape, with the JSON string key.
      const written = harness.value().targets;
      assert.equal(typeof written, "string");
      const parsed = JSON.parse(written)["workspace:" + WORKSPACE_ID];
      assert.equal(parsed.useGlobal, true);
      assert.equal(parsed.salt, "");
      assert.equal(parsed.hash, "");

      // The user just configured it from the active workspace: it stays open.
      assert.equal(engine.getState().locked, false, "setting a password must not lock the current target");
      harness.notify();
      assert.equal(engine.getState().locked, false, "the next form change must not lock the target being configured");
    } finally {
      engine.dispose();
    }
  });

  test("a useGlobal target locks on entering and unlocks with the global password", async () => {
    const { engine } = await createEngine(
      {
        globalHash: HASH,
        globalSalt: SALT,
        targets: targetMap([{ kind: "workspace", id: WORKSPACE_ID, label: "demo", useGlobal: true }]),
      },
      makeServices(),
    );
    try {
      const locked = engine.getState();
      assert.equal(locked.locked, true, "the active protected workspace must lock");
      assert.equal(locked.scope, "target");
      assert.equal(locked.reason, "target");
      assert.equal(locked.targetId, WORKSPACE_ID);
      assert.equal(locked.hasGlobalPassword, true);

      const result = await engine.tryUnlock(PASSWORD);
      assert.deepEqual(result, { ok: true });
      const after = engine.getState();
      assert.equal(after.locked, false, "the global password unlocks a useGlobal target");
      assert.equal(after.scope, null);
      assert.equal(after.targetId, null);
    } finally {
      engine.dispose();
    }
  });

  test("a useGlobal target rejects a wrong password and keeps the lock screen", async () => {
    const { engine } = await createEngine(
      {
        globalHash: HASH,
        globalSalt: SALT,
        targets: targetMap([{ kind: "workspace", id: WORKSPACE_ID, label: "demo", useGlobal: true }]),
      },
      makeServices(),
    );
    try {
      assert.equal(engine.getState().locked, true);
      const result = await engine.tryUnlock("not the password");
      assert.deepEqual(result, { ok: false, error: "wrong-password" });
      const state = engine.getState();
      assert.equal(state.locked, true, "a failed unlock must not unlock the target");
      assert.equal(state.failures, 1, "the failure counter must advance");
    } finally {
      engine.dispose();
    }
  });

  test("removing the global password unprotects a useGlobal target (no lock without a password)", async () => {
    const { engine } = await createEngine(
      {
        globalHash: HASH,
        globalSalt: SALT,
        targets: targetMap([{ kind: "workspace", id: WORKSPACE_ID, label: "demo", useGlobal: true }]),
      },
      makeServices(),
    );
    try {
      assert.equal(engine.getState().locked, true, "precondition: the useGlobal target is locked");

      const cleared = await engine.setGlobalPassword("");
      assert.equal(cleared, true);
      const state = engine.getState();
      assert.equal(state.hasGlobalPassword, false);
      assert.equal(state.targets["workspace:" + WORKSPACE_ID].useGlobal, true, "the entry itself is kept");
      assert.equal(state.locked, false, "a useGlobal target cannot lock once the global password is gone");
      assert.equal(engine.lockNow("manual"), false, "nothing to unlock with => lockNow must decline");
    } finally {
      engine.dispose();
    }
  });

  test("listSelectableTargets reports locked/useGlobal for workspaces and sessions", async () => {
    const { engine } = await createEngine(
      {
        globalHash: HASH,
        globalSalt: SALT,
        targets: targetMap([
          { kind: "workspace", id: WORKSPACE_ID, label: "demo", useGlobal: true },
          {
            kind: "session",
            id: SESSION_ID,
            label: "Release work",
            salt: OWN_SALT,
            hash: OWN_HASH,
            iterations: 210000,
          },
        ]),
      },
      makeServices(),
    );
    try {
      const selectable = engine.listSelectableTargets();
      assert.ok(Array.isArray(selectable.workspaces), "workspaces must be an array");
      assert.ok(Array.isArray(selectable.sessions), "sessions must be an array");

      const workspace = selectable.workspaces.find((item) => item.id === WORKSPACE_ID);
      assert.ok(workspace, "the fixture workspace must be listed");
      assert.equal(workspace.locked, true);
      assert.equal(workspace.useGlobal, true, "useGlobal must be exposed to the settings page");
      assert.equal(workspace.label, "demo");
      assert.equal(workspace.path, "F:\\work\\demo");

      const session = selectable.sessions.find((item) => item.id === SESSION_ID);
      assert.ok(session, "the fixture session must be listed");
      assert.equal(session.locked, true);
      assert.equal(session.useGlobal, false, "an own-password target must not claim useGlobal");
      assert.equal(session.label, "Release work");
      assert.equal(session.workspaceLabel, "demo");
    } finally {
      engine.dispose();
    }
  });

  test("a global unlock does not immediately relock another protected target", async () => {
    // Both targets are protected: the active session has its own password, the
    // workspace reuses the global one. _rememberGlobalUnlock must add both keys.
    const { engine, harness } = await createEngine(
      {
        globalLock: true,
        globalHash: HASH,
        globalSalt: SALT,
        targets: targetMap([
          { kind: "workspace", id: WORKSPACE_ID, label: "demo", useGlobal: true },
          {
            kind: "session",
            id: SESSION_ID,
            label: "Release work",
            salt: OWN_SALT,
            hash: OWN_HASH,
            iterations: 210000,
          },
        ]),
      },
      makeServices(),
    );
    try {
      const locked = engine.getState();
      assert.equal(locked.locked, true, "startup lock");
      assert.equal(locked.scope, "global");

      const result = await engine.tryUnlock(PASSWORD);
      assert.deepEqual(result, { ok: true });
      assert.equal(engine.getState().locked, false, "the global password unlocks the app");

      // The lockState write notifies the form, which re-evaluates target locks.
      harness.notify();
      const after = engine.getState();
      assert.equal(after.locked, false, "a second target-scoped lock screen must not appear");
      assert.equal(after.scope, null);
      assert.equal(after.targetId, null);
    } finally {
      engine.dispose();
    }
  });
}
