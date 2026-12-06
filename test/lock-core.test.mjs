// dsh-lock — unit tests for the DOM-free client core (src/client/lock-core.js).
//
// src/client/lock-core.js is a concatenated-bundle source, not an ES module, so
// we evaluate it the same way the browser bundle does and read the global it
// exposes: new Function(source + ';return globalThis.__DSH_LOCK_CORE__')().
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { pbkdf2Sync } from "node:crypto";

const CORE_URL = new URL("../src/client/lock-core.js", import.meta.url);

// Fixed vector parameters. 16-byte salt, PBKDF2-SHA256, 210000 iterations, 32-byte key.
const VECTOR_PASSWORD = "correct horse battery staple";
const VECTOR_SALT = "00112233445566778899aabbccddeeff";
const VECTOR_ITERATIONS = 210000;
const VECTOR_HASH = pbkdf2Sync(
  VECTOR_PASSWORD,
  Buffer.from(VECTOR_SALT, "hex"),
  VECTOR_ITERATIONS,
  32,
  "sha256",
).toString("hex");

function loadCore() {
  const source = readFileSync(CORE_URL, "utf8");
  const factory = new Function(source + "\n;return globalThis.__DSH_LOCK_CORE__;");
  const core = factory();
  assert.equal(typeof core, "object", "lock-core must expose globalThis.__DSH_LOCK_CORE__");
  assert.notEqual(core, null, "lock-core global must not be null");
  return core;
}

// Resolve a function by its contract name, tolerating a couple of obvious aliases.
function need(core, names, label) {
  for (const name of names) {
    if (typeof core[name] === "function") return core[name];
  }
  assert.fail("lock-core must expose " + label + " (tried: " + names.join(", ") + ")");
}

const hasCore = existsSync(CORE_URL);

if (!hasCore) {
  test("lock-core unit tests", { skip: "src/client/lock-core.js has not been written yet" }, () => {});
} else {
  const core = loadCore();

  test("core exposes the documented surface", () => {
    const required = [
      "bytesToHex",
      "hexToBytes",
      "hashPassword",
      "verifyPassword",
      "timingSafeEqualHex",
      "parseTimeToMinutes",
      "isWithinSchedule",
      "parseTargets",
      "serializeTargets",
      "parseLockState",
      "serializeLockState",
    ];
    const names = new Set(Object.keys(core));
    // Alias-tolerant presence check (hash/window/pack names vary by author).
    need(core, ["hashPassword"], "hashPassword()");
    need(core, ["verifyPassword"], "verifyPassword()");
    need(core, ["bytesToHex"], "bytesToHex()");
    need(core, ["hexToBytes"], "hexToBytes()");
    need(core, ["timingSafeEqualHex", "constantTimeEqualHex", "safeHexEqual"], "constant-time hex compare");
    need(core, ["parseTimeToMinutes", "hhmmToMinutes", "parseHHMM"], "parseTimeToMinutes()");
    need(core, ["isWithinSchedule", "isWithinWindow", "inScheduleWindow"], "isWithinSchedule()");
    need(core, ["parseTargets", "parseTargetMap"], "parseTargets()");
    need(core, ["serializeTargets", "serializeTargetMap", "stringifyTargets"], "serializeTargets()");
    need(core, ["parseLockState", "unpackLockState"], "parseLockState()");
    need(core, ["serializeLockState", "packLockState"], "serializeLockState()");
    assert.ok(names.size >= 10, "lock-core should expose more than a couple of helpers");
  });

  test("hex helpers round-trip bytes", () => {
    const bytes = new Uint8Array([0, 1, 15, 16, 255]);
    const hex = core.bytesToHex(bytes);
    assert.equal(hex, "00010f10ff");
    const back = core.hexToBytes(hex);
    assert.ok(back instanceof Uint8Array, "hexToBytes should return a Uint8Array");
    assert.deepEqual(Array.from(back), [0, 1, 15, 16, 255]);
    assert.equal(core.bytesToHex(core.hexToBytes("deadbeef")), "deadbeef");
    assert.equal(core.hexToBytes("").length, 0);
  });

  test("hashPassword produces a 16-byte salt and 32-byte hash as hex", async () => {
    const record = await core.hashPassword("hunter2");
    assert.equal(typeof record, "object");
    assert.notEqual(record, null);
    assert.match(record.salt, /^[0-9a-f]{32}$/i, "salt should be 16 bytes of hex");
    assert.match(record.hash, /^[0-9a-f]{64}$/i, "hash should be 32 bytes of hex");
    assert.equal(record.iterations, VECTOR_ITERATIONS, "must use 210000 PBKDF2 iterations");
  });

  test("hashPassword/verifyPassword round-trip and reject a wrong password", async () => {
    const record = await core.hashPassword("hunter2");
    assert.equal(await core.verifyPassword("hunter2", record), true);
    assert.equal(await core.verifyPassword("Hunter2", record), false);
    assert.equal(await core.verifyPassword("", record), false);
  });

  test("hashPassword is deterministic for an explicit salt and iterations", async () => {
    const a = await core.hashPassword(VECTOR_PASSWORD, VECTOR_SALT, VECTOR_ITERATIONS);
    const b = await core.hashPassword(VECTOR_PASSWORD, VECTOR_SALT, VECTOR_ITERATIONS);
    assert.equal(a.salt, VECTOR_SALT);
    assert.equal(a.hash, b.hash, "same password + salt + iterations must produce the same hash");
  });

  test("verifyPassword accepts a vector computed independently with node:crypto", async () => {
    // VECTOR_HASH is computed with pbkdf2Sync, outside the plugin code.
    assert.match(VECTOR_HASH, /^[0-9a-f]{64}$/);
    const record = { salt: VECTOR_SALT, hash: VECTOR_HASH, iterations: VECTOR_ITERATIONS };
    assert.equal(await core.verifyPassword(VECTOR_PASSWORD, record), true);
    assert.equal(await core.verifyPassword(VECTOR_PASSWORD + "x", record), false);
  });

  test("hashPassword with the fixed vector matches node:crypto pbkdf2Sync", async () => {
    const record = await core.hashPassword(VECTOR_PASSWORD, VECTOR_SALT, VECTOR_ITERATIONS);
    assert.equal(record.hash.toLowerCase(), VECTOR_HASH, "client PBKDF2 must match node:crypto PBKDF2-SHA256");
  });

  test("constant-time hex compare", () => {
    const eq = need(core, ["timingSafeEqualHex", "constantTimeEqualHex", "safeHexEqual"], "constant-time hex compare");
    assert.equal(eq("deadbeef", "deadbeef"), true);
    assert.equal(eq("deadbeef", "deadbeee"), false);
    assert.equal(eq("deadbeef", "deadbee"), false, "different lengths compare unequal without throwing");
    // Final contract (lock-core.js timingSafeEqualHex): equal empty strings are
    // equal; non-string and empty-vs-non-empty inputs compare defensively.
    assert.equal(eq("", ""), true, "equal empty strings compare equal");
    assert.equal(eq("", "00"), false);
    assert.equal(eq(null, "deadbeef"), false);
    assert.equal(eq(undefined, undefined), false);
    assert.equal(eq("DEADBEEF", " deadbeef "), true, "compare is case-insensitive and trims whitespace");
  });

  test("parseTimeToMinutes parses strict HH:MM and rejects garbage", () => {
    assert.equal(core.parseTimeToMinutes("00:00"), 0);
    assert.equal(core.parseTimeToMinutes("07:00"), 420);
    assert.equal(core.parseTimeToMinutes("22:00"), 1320);
    assert.equal(core.parseTimeToMinutes("23:59"), 1439);
    for (const bad of ["", "abc", "24:00", "12:60", "-1:00", "23:5", null, undefined, 3600]) {
      assert.equal(core.parseTimeToMinutes(bad), null, "invalid time " + String(bad) + " must parse to null");
    }
  });

  test("isWithinSchedule handles a daytime window with inclusive start and exclusive end", () => {
    const start = 9 * 60; // 09:00
    const end = 17 * 60; // 17:00
    const inWindow = need(core, ["isWithinSchedule", "isWithinWindow", "inScheduleWindow"], "isWithinSchedule");
    assert.equal(inWindow(8 * 60 + 59, start, end), false);
    assert.equal(inWindow(9 * 60, start, end), true, "start minute is inside the window");
    assert.equal(inWindow(12 * 60, start, end), true);
    assert.equal(inWindow(16 * 60 + 59, start, end), true);
    assert.equal(inWindow(17 * 60, start, end), false, "end minute is outside the window");
    assert.equal(inWindow(17 * 60 + 1, start, end), false);
  });

  test("isWithinSchedule handles an overnight window (22:00-07:00)", () => {
    const start = 22 * 60;
    const end = 7 * 60;
    const inWindow = need(core, ["isWithinSchedule", "isWithinWindow", "inScheduleWindow"], "isWithinSchedule");
    assert.equal(inWindow(21 * 60 + 59, start, end), false);
    assert.equal(inWindow(22 * 60, start, end), true, "22:00 is inside");
    assert.equal(inWindow(23 * 60 + 59, start, end), true);
    assert.equal(inWindow(0, start, end), true, "midnight is inside");
    assert.equal(inWindow(6 * 60 + 59, start, end), true);
    assert.equal(inWindow(7 * 60, start, end), false, "07:00 is outside");
    assert.equal(inWindow(12 * 60, start, end), false);
  });

  test("isWithinSchedule treats equal start/end as a disabled (empty) window", () => {
    const inWindow = need(core, ["isWithinSchedule", "isWithinWindow", "inScheduleWindow"], "isWithinSchedule");
    for (const minute of [0, 360, 720, 1320]) {
      assert.equal(inWindow(minute, 600, 600), false, "equal start/end must never be inside");
    }
  });

  test("parseTargets always returns an object", () => {
    const parse = need(core, ["parseTargets", "parseTargetMap"], "parseTargets");
    for (const bad of ["", "not json", "{", "null", "[]", "[1,2]", "42", null, undefined]) {
      assert.deepEqual(parse(bad), {}, "malformed targets " + String(bad) + " must parse to {}");
    }
    assert.deepEqual(parse("{}"), {});
  });

  test("parseTargets keeps well-formed workspace/session entries and drops invalid ones", () => {
    const parse = need(core, ["parseTargets", "parseTargetMap"], "parseTargets");
    const workspace = {
      kind: "workspace",
      id: "ws_abc",
      label: "my project",
      salt: "aabbccddeeff00112233445566778899",
      hash: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      iterations: 210000,
      createdAt: 1730000000000,
    };
    const session = {
      kind: "session",
      id: "sess_123",
      label: "release work",
      salt: "ffeeddccbbaa99887766554433221100",
      hash: "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210",
      iterations: 210000,
      createdAt: 1730000000001,
    };
    const raw = JSON.stringify({
      "workspace:ws_abc": workspace,
      "session:sess_123": session,
      "workspace:bad-null": null,
      "workspace:bad-string": "nope",
      "session:no-id": { kind: "session", label: "missing id" },
    });
    const parsed = parse(raw);
    assert.deepEqual(parsed["workspace:ws_abc"], workspace);
    assert.deepEqual(parsed["session:sess_123"], session);
    assert.equal(parsed["workspace:bad-null"], undefined);
    assert.equal(parsed["workspace:bad-string"], undefined);
    assert.equal(parsed["session:no-id"], undefined);
  });

  test("serializeTargets/parseTargets round-trip", () => {
    const parse = need(core, ["parseTargets", "parseTargetMap"], "parseTargets");
    const serialize = need(core, ["serializeTargets", "serializeTargetMap", "stringifyTargets"], "serializeTargets");
    const map = {
      "workspace:ws_1": {
        kind: "workspace", id: "ws_1", label: "one",
        salt: "00", hash: "11", iterations: 210000, createdAt: 1,
      },
    };
    const text = serialize(map);
    assert.equal(typeof text, "string");
    assert.deepEqual(JSON.parse(text), map);
    assert.deepEqual(parse(text), map);
    assert.deepEqual(parse(serialize({})), {});
  });

  test("lockState pack/parse round-trip and malformed input", () => {
    const pack = need(core, ["serializeLockState", "packLockState"], "serializeLockState");
    const unpack = need(core, ["parseLockState", "unpackLockState"], "parseLockState");
    const state = {
      locked: true,
      at: 1730000000000,
      clientId: "client_abc",
      reason: "idle",
      scope: "global",
      targetId: null,
    };
    const text = pack(state);
    assert.equal(typeof text, "string");
    assert.deepEqual(unpack(text), state);
    for (const bad of ["", "not json", "{", "null", "[]", null, undefined]) {
      const parsed = unpack(bad);
      assert.equal(typeof parsed, "object", "malformed lockState must parse to an object");
      assert.notEqual(parsed, null);
      assert.ok(!parsed.locked, "malformed lockState must never report locked");
    }
    assert.equal(unpack(pack({ locked: false })).locked, false);
  });

  // --- v2: per-target "use the global password" entries ---------------------

  test("sanitizeTarget keeps a useGlobal entry and drops its salt/hash", () => {
    const sanitize = need(core, ["sanitizeTarget"], "sanitizeTarget");
    const result = sanitize({
      kind: "workspace",
      id: "ws_1",
      label: "demo",
      useGlobal: true,
      salt: "aabb",
      hash: "ccddeeff",
      iterations: 1000,
      createdAt: 5,
    });
    assert.ok(result && typeof result === "object", "a valid useGlobal target must be kept");
    assert.equal(result.key, "workspace:ws_1");
    const entry = result.value;
    assert.equal(entry.kind, "workspace");
    assert.equal(entry.id, "ws_1");
    assert.equal(entry.label, "demo");
    assert.equal(entry.useGlobal, true);
    assert.equal(entry.salt, "", "a useGlobal entry must not keep a stale salt");
    assert.equal(entry.hash, "", "a useGlobal entry must not keep a stale hash");
    assert.equal(Number.isInteger(entry.iterations), true);
    assert.equal(entry.createdAt, 5);

    // No salt/hash at all is fine for useGlobal; without useGlobal it is invalid.
    assert.ok(sanitize({ kind: "session", id: "sess_1", useGlobal: true }));
    assert.equal(sanitize({ kind: "session", id: "sess_1" }), null);
    assert.equal(sanitize({ kind: "desktop", id: "sess_1", useGlobal: true }), null);
    assert.equal(sanitize({ kind: "workspace", id: "", useGlobal: true }), null);
    assert.equal(sanitize({ id: "ws_1", useGlobal: true }), null);
    assert.equal(sanitize(null), null);
  });

  test("parseTargets/serializeTargets round-trip useGlobal entries and reject invalid ones", () => {
    const parse = need(core, ["parseTargets", "parseTargetMap"], "parseTargets");
    const serialize = need(core, ["serializeTargets", "serializeTargetMap", "stringifyTargets"], "serializeTargets");

    const map = {
      "workspace:ws_1": {
        kind: "workspace", id: "ws_1", label: "demo", useGlobal: true, salt: "", hash: "",
        iterations: 210000, createdAt: 1,
      },
      "session:sess_1": {
        kind: "session", id: "sess_1", label: "release", salt: "00", hash: "11",
        iterations: 210000, createdAt: 2,
      },
    };
    const text = serialize(map);
    assert.equal(typeof text, "string");
    const parsed = parse(text);
    assert.deepEqual(parsed, map, "useGlobal entries must survive a serialize/parse round-trip");
    assert.deepEqual(parse(serialize(parsed)), parsed, "serialization must be stable");

    // A keyed entry may omit kind/id; they are recovered from the key.
    const keyed = parse(JSON.stringify({ "workspace:ws_2": { useGlobal: true, label: "from key" } }));
    assert.equal(keyed["workspace:ws_2"].kind, "workspace");
    assert.equal(keyed["workspace:ws_2"].id, "ws_2");
    assert.equal(keyed["workspace:ws_2"].useGlobal, true);
    assert.equal(keyed["workspace:ws_2"].salt, "");
    assert.equal(keyed["workspace:ws_2"].hash, "");

    const invalid = parse(JSON.stringify({
      // no kind at all and the key cannot supply one
      "broken": { id: "x", useGlobal: true },
      // empty id, key has no usable id either
      "workspace:": { kind: "workspace", id: "", useGlobal: true },
      // unknown kind
      "unknown:x_1": { kind: "desktop", id: "x_1", useGlobal: true },
      // own-password entry without a hash
      "session:sess_no_hash": { kind: "session", id: "sess_no_hash", salt: "aabb" },
      // not an object
      "workspace:ws_3": "nope",
    }));
    assert.deepEqual(invalid, {}, "invalid useGlobal and own-password entries must be dropped");
  });

  test("targetIsProtected matrix (own password, useGlobal, empty, garbage)", () => {
    const protectedFn = need(core, ["targetIsProtected"], "targetIsProtected");

    assert.equal(protectedFn({ salt: "aa", hash: "bb" }, false), true, "own password protects without a global one");
    assert.equal(protectedFn({ salt: "aa", hash: "bb" }, true), true);
    assert.equal(protectedFn({ useGlobal: true }, true), true, "useGlobal protects while a global password exists");
    assert.equal(protectedFn({ useGlobal: true }, false), false, "useGlobal cannot protect without a global password");
    assert.equal(protectedFn({ useGlobal: true, salt: "aa", hash: "bb" }, false), false,
      "useGlobal ignores stale salt/hash");
    assert.equal(protectedFn({ salt: "aa" }, true), false, "a half-written own password never protects");
    assert.equal(protectedFn({}, true), false);
    assert.equal(protectedFn(null, true), false);
    assert.equal(protectedFn(undefined, true), false);
    assert.equal(protectedFn("workspace:ws_1", true), false);
  });
}
