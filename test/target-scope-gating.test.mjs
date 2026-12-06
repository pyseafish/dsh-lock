// dsh-lock — v2 regression tests: workspaceLock/sessionLock are MASTER SWITCHES.
//
// Bug pinned here (found in v2 E2E, fixed 2026-12-06): a saved workspace or
// session target locked even with its scope switch off, and flipping the switch
// off while locked did not unlock. Rules:
//   * a workspace target is honored only while settings.workspaceLock === true;
//   * a session target is honored only while settings.sessionLock === true;
//   * a session without an enabled session target falls back to its owning
//     workspace target (which then still needs workspaceLock === true);
//   * switching the scope off unlocks immediately (no trap);
//   * the location fallback (§4.5) respects the same switches;
//   * the settings page auto-enables the matching switch when a target password
//     is saved, otherwise the new password would silently do nothing.
//
// Loads src/client/lock-core.js + src/client/lock-engine.js standalone with a
// mutable fake config form and the §4.5 fake services (same harness style as
// test/target-passwords.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { pbkdf2Sync } from "node:crypto";

const CORE_URL = new URL("../src/client/lock-core.js", import.meta.url);
const ENGINE_URL = new URL("../src/client/lock-engine.js", import.meta.url);
const SETTINGS_PAGE_URL = new URL("../src/client/settings-page.js", import.meta.url);

const PASSWORD = "correct horse battery staple";
const SALT = "00112233445566778899aabbccddeeff";
const ITERATIONS = 210000;
const HASH = pbkdf2Sync(PASSWORD, Buffer.from(SALT, "hex"), ITERATIONS, 32, "sha256").toString("hex");

// Shape-valid hex pair (not a real hash): enough for parseTargets/sanitizeTarget.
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
  return { form, writes, notify, value: () => snapshot.value };
}

function makeStore(getSnapshot) {
  return {
    getSnapshot,
    subscribe() {
      return function () {};
    },
  };
}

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
          workspaces: [{ workspaceId, sessionIds: [sessionId], path: "F:\\work\\demo" }],
        };
      }),
    },
  };
}

function targetMap(entries) {
  const map = {};
  for (const entry of entries) map[entry.kind + ":" + entry.id] = Object.assign({ createdAt: 1 }, entry);
  return JSON.stringify(map);
}

async function createEngine(valueOverrides, services) {
  const Engine = loadEngineClass();
  const harness = makeForm(settings(valueOverrides));
  const engine = new Engine(null, harness.form);
  if (services !== null && services !== undefined) engine.attachTargetServices(services);
  await engine.start();
  return { engine, harness };
}

const OWN_WORKSPACE_TARGET = { kind: "workspace", id: WORKSPACE_ID, label: "demo", salt: OWN_SALT, hash: OWN_HASH, iterations: ITERATIONS };
const OWN_SESSION_TARGET = { kind: "session", id: SESSION_ID, label: "Release work", salt: OWN_SALT, hash: OWN_HASH, iterations: ITERATIONS };

const hasSources = existsSync(CORE_URL) && existsSync(ENGINE_URL);

if (!hasSources) {
  test("target scope gating tests", { skip: "src/client sources have not been written yet" }, () => {});
} else {
  test("workspace target with workspaceLock=false is inactive: no active target, no lock", async () => {
    const { engine } = await createEngine(
      {
        workspaceLock: false,
        targets: targetMap([OWN_WORKSPACE_TARGET]),
      },
      makeServices(),
    );
    try {
      assert.equal(engine.getActiveTarget(), null, "workspaceLock=false must disable workspace targets");
      const state = engine.getState();
      assert.equal(state.locked, false, "a disabled scope must not lock");
      assert.equal(state.scope, null);
      assert.equal(state.targetId, null);
      assert.equal(engine.lockNow("manual"), false, "nothing protected is active, so lockNow must decline");
    } finally {
      engine.dispose();
    }
  });

  test("workspace target with workspaceLock=true locks the workspace scope", async () => {
    const { engine } = await createEngine(
      { workspaceLock: true, targets: targetMap([OWN_WORKSPACE_TARGET]) },
      makeServices(),
    );
    try {
      const active = engine.getActiveTarget();
      assert.deepEqual(active, { kind: "workspace", id: WORKSPACE_ID, label: "demo" });
      const state = engine.getState();
      assert.equal(state.locked, true);
      assert.equal(state.scope, "target");
      assert.equal(state.reason, "target");
      assert.equal(state.targetId, WORKSPACE_ID);
    } finally {
      engine.dispose();
    }
  });

  test("session target with sessionLock=false falls back to the workspace target", async () => {
    const { engine } = await createEngine(
      {
        workspaceLock: true,
        sessionLock: false,
        targets: targetMap([OWN_SESSION_TARGET, OWN_WORKSPACE_TARGET]),
      },
      makeServices(),
    );
    try {
      const active = engine.getActiveTarget();
      assert.deepEqual(
        active,
        { kind: "workspace", id: WORKSPACE_ID, label: "demo" },
        "the disabled session scope must fall through to the owning workspace target",
      );
      const state = engine.getState();
      assert.equal(state.locked, true);
      assert.equal(state.scope, "target");
      assert.equal(state.targetId, WORKSPACE_ID);
    } finally {
      engine.dispose();
    }
  });

  test("session target with sessionLock=true and workspaceLock=false locks the session only", async () => {
    const { engine } = await createEngine(
      {
        workspaceLock: false,
        sessionLock: true,
        targets: targetMap([OWN_SESSION_TARGET, OWN_WORKSPACE_TARGET]),
      },
      makeServices(),
    );
    try {
      const active = engine.getActiveTarget();
      assert.deepEqual(active, { kind: "session", id: SESSION_ID, label: "Release work" });
      assert.equal(engine.getState().locked, true);
      assert.equal(engine.getState().targetId, SESSION_ID);
    } finally {
      engine.dispose();
    }
  });

  test("flipping a scope switch off while locked auto-unlocks, and back on locks again", async () => {
    const { engine } = await createEngine(
      { workspaceLock: true, targets: targetMap([OWN_WORKSPACE_TARGET]) },
      makeServices(),
    );
    try {
      assert.equal(engine.getState().locked, true, "precondition: the workspace target is locked");

      const off = await engine.setField("workspaceLock", false);
      assert.equal(off, true);
      let state = engine.getState();
      assert.equal(state.locked, false, "disabling the scope must not trap the user behind the lock screen");
      assert.equal(state.scope, null);
      assert.equal(engine.getActiveTarget(), null);

      const on = await engine.setField("workspaceLock", true);
      assert.equal(on, true);
      state = engine.getState();
      assert.equal(state.locked, true, "re-enabling the scope protects the active target again");
      assert.equal(state.scope, "target");
      assert.equal(state.targetId, WORKSPACE_ID);
    } finally {
      engine.dispose();
    }
  });

  test("location fallback respects the workspace/session master switches", async () => {
    const hadLocation = Object.prototype.hasOwnProperty.call(globalThis, "location");
    const previous = globalThis.location;
    const Engine = loadEngineClass();
    try {
      globalThis.location = { hash: "#/workspace/" + WORKSPACE_ID, search: "" };
      const harness = makeForm(settings({ workspaceLock: false, targets: targetMap([OWN_WORKSPACE_TARGET]) }));
      const engine = new Engine(null, harness.form);
      await engine.start();
      try {
        assert.equal(engine.getActiveTarget(), null, "location fallback: workspaceLock=false disables the workspace id");
        assert.equal(engine.getState().locked, false);

        await engine.setField("workspaceLock", true);
        assert.deepEqual(engine.getActiveTarget(), { kind: "workspace", id: WORKSPACE_ID, label: WORKSPACE_ID });
        assert.equal(engine.getState().locked, true);
      } finally {
        engine.dispose();
      }

      // Session entries in the URL obey sessionLock the same way.
      globalThis.location = { hash: "#/session/" + SESSION_ID, search: "" };
      const harness2 = makeForm(settings({ sessionLock: false, targets: targetMap([OWN_SESSION_TARGET]) }));
      const engine2 = new Engine(null, harness2.form);
      await engine2.start();
      try {
        assert.equal(engine2.getActiveTarget(), null, "location fallback: sessionLock=false disables the session id");
        assert.equal(engine2.getState().locked, false);
        await engine2.setField("sessionLock", true);
        assert.deepEqual(engine2.getActiveTarget(), { kind: "session", id: SESSION_ID, label: SESSION_ID });
      } finally {
        engine2.dispose();
      }
    } finally {
      if (hadLocation) globalThis.location = previous;
      else delete globalThis.location;
    }
  });

  test("settings page auto-enables the matching scope switch when a target password is saved", () => {
    if (!existsSync(SETTINGS_PAGE_URL)) {
      assert.ok(false, "src/client/settings-page.js must exist to verify the auto-enable helper");
    }
    const source = readFileSync(SETTINGS_PAGE_URL, "utf8");
    assert.ok(source.includes("enableTargetScope"), "settings-page.js must define enableTargetScope(kind)");
    assert.match(
      source,
      /enableTargetScope\(currentForm\.kind\)/,
      "both save paths must call enableTargetScope with the saved target kind",
    );
    assert.match(source, /field = kind === "workspace" \? "workspaceLock" : "sessionLock"/);
    assert.match(source, /engine\.setField\(field, true\)/, "the helper must write the switch through the engine");
  });
}
