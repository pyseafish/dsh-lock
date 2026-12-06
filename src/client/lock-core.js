/**
 * dsh-lock — DOM-free core helpers: password hashing, schedule/idle math,
 * target map and lock-state serialisation.
 *
 * Contract (ARCHITECTURE.md §4.1/§4.4/§8):
 * - Plain script, concatenated into the client bundle later: no import/export,
 *   no top-level await, no DOM access.
 * - Also loads standalone (Node >= 22) — this file is loaded in tests through
 *   \`new Function(source + ';return globalThis.__DSH_LOCK_CORE__')()\`.
 * - Never throws for malformed input: parse/serialize helpers degrade to empty
 *   values. Only hashPassword rejects when WebCrypto is unavailable.
 *
 * Exposes: top-level const LOCK_CORE and globalThis.__DSH_LOCK_CORE__.
 */
const LOCK_CORE = (function () {
  "use strict";

  /** PBKDF2-SHA256 work factor. Bump only with a migration path. */
  const PBKDF2_ITERATIONS = 210000;
  const SALT_BYTES = 16;
  const HASH_BYTES = 32;
  const TARGET_KINDS = ["workspace", "session"];
  const LOCK_REASONS = ["startup", "idle", "schedule", "manual", "target"];
  const TARGET_KEY_SEPARATOR = ":";

  /**
   * Default settings snapshot. Mirrors the Host config schema (ARCHITECTURE.md
   * §3). Kept here so the engine and the settings page can render before the
   * config form snapshot is ready.
   */
  const DEFAULT_SETTINGS = Object.freeze({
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
  });

  // ---------------------------------------------------------------------------
  // Environment helpers
  // ---------------------------------------------------------------------------

  function getCrypto() {
    try {
      const web = globalThis.crypto;
      if (web && web.subtle && typeof web.subtle.importKey === "function") return web;
    } catch (error) {
      /* fall through */
    }
    try {
      if (typeof require === "function") {
        const nodeCrypto = require("crypto");
        const web = nodeCrypto && nodeCrypto.webcrypto;
        if (web && web.subtle && typeof web.subtle.importKey === "function") return web;
      }
    } catch (error) {
      /* fall through */
    }
    return null;
  }

  function hasCrypto() {
    return getCrypto() !== null;
  }

  function utf8Bytes(text) {
    const value = typeof text === "string" ? text : String(text === undefined || text === null ? "" : text);
    try {
      if (typeof TextEncoder === "function") return new TextEncoder().encode(value);
    } catch (error) {
      /* fall through to the manual encoder */
    }
    // Minimal UTF-8 encoder for exotic environments without TextEncoder.
    const out = [];
    for (let index = 0; index < value.length; index += 1) {
      let code = value.charCodeAt(index);
      if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length) {
        const next = value.charCodeAt(index + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
          index += 1;
        }
      }
      if (code < 0x80) out.push(code);
      else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      else if (code < 0x10000) out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      else out.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
    return new Uint8Array(out);
  }

  /** Cryptographically strong random bytes. Falls back to Math.random (still fine for salts/ids, never for keys). */
  function randomBytes(length) {
    const size = Math.max(0, Math.floor(typeof length === "number" && isFinite(length) ? length : 0));
    const bytes = new Uint8Array(size);
    const web = getCrypto();
    try {
      if (web && typeof web.getRandomValues === "function") {
        web.getRandomValues(bytes);
        return bytes;
      }
    } catch (error) {
      /* fall through */
    }
    for (let index = 0; index < size; index += 1) bytes[index] = Math.floor(Math.random() * 256) & 0xff;
    return bytes;
  }

  // ---------------------------------------------------------------------------
  // Hex helpers
  // ---------------------------------------------------------------------------

  function bytesToHex(bytes) {
    if (!bytes || typeof bytes.length !== "number") return "";
    let out = "";
    for (let index = 0; index < bytes.length; index += 1) {
      const value = bytes[index] & 0xff;
      out += value < 16 ? "0" + value.toString(16) : value.toString(16);
    }
    return out;
  }

  /** Decodes hex to bytes. Invalid/odd input yields an empty array (callers treat that as "no hash"). */
  function hexToBytes(hex) {
    if (typeof hex !== "string") return new Uint8Array(0);
    let text = hex.trim().toLowerCase();
    if (text.indexOf("0x") === 0) text = text.slice(2);
    if (!/^[0-9a-f]*$/.test(text) || text.length % 2 !== 0) return new Uint8Array(0);
    const bytes = new Uint8Array(text.length / 2);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = parseInt(text.slice(index * 2, index * 2 + 2), 16);
    }
    return bytes;
  }

  function isHex(value) {
    return typeof value === "string" && /^[0-9a-f]+$/i.test(value) && value.length % 2 === 0;
  }

  /**
   * Length-independent-ish constant time comparison of two hex strings.
   * Length itself is not secret; every character is compared with XOR/OR so a
   * mismatch position cannot be timed.
   */
  function timingSafeEqualHex(left, right) {
    if (typeof left !== "string" || typeof right !== "string") return false;
    const a = left.trim().toLowerCase();
    const b = right.trim().toLowerCase();
    if (a.length !== b.length) return false;
    if (a.length === 0) return true;
    let diff = 0;
    for (let index = 0; index < a.length; index += 1) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
    return diff === 0;
  }

  function normalizeIterations(value) {
    const number = typeof value === "number" ? value : parseInt(value, 10);
    if (!isFinite(number) || number < 1) return PBKDF2_ITERATIONS;
    return Math.floor(number);
  }

  // ---------------------------------------------------------------------------
  // Password hashing (PBKDF2-SHA256, 210k iterations, random 16-byte salt)
  // ---------------------------------------------------------------------------

  /**
   * @param {string} password
   * @param {string} [saltHex] optional fixed salt (tests / re-derivation)
   * @param {number} [iterations] optional work factor override
   * @returns {Promise<{salt: string, hash: string, iterations: number}>} hex salt + hex digest
   */
  async function hashPassword(password, saltHex, iterations) {
    const web = getCrypto();
    if (!web) throw new Error("dsh-lock: WebCrypto unavailable");
    const count = normalizeIterations(iterations);
    let salt = isHex(saltHex) && saltHex.length >= 2 ? hexToBytes(saltHex) : randomBytes(SALT_BYTES);
    if (salt.length === 0) salt = randomBytes(SALT_BYTES);
    const key = await web.subtle.importKey("raw", utf8Bytes(password), { name: "PBKDF2" }, false, ["deriveBits"]);
    const bits = await web.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: count },
      key,
      HASH_BYTES * 8
    );
    return { salt: bytesToHex(salt), hash: bytesToHex(new Uint8Array(bits)), iterations: count };
  }

  /**
   * @param {string} password
   * @param {{salt?: string, hash?: string, iterations?: number}} record
   * @returns {Promise<boolean>} false for any malformed record or environment error
   */
  async function verifyPassword(password, record) {
    try {
      if (!record || typeof record !== "object") return false;
      if (!isHex(record.salt) || !isHex(record.hash)) return false;
      const candidate = await hashPassword(password, record.salt, record.iterations);
      return timingSafeEqualHex(candidate.hash, record.hash);
    } catch (error) {
      return false;
    }
  }

  /** Unique id with an optional human-readable prefix, e.g. "client_a3f0...". */
  function randomId(prefix) {
    const hex = bytesToHex(randomBytes(8));
    const tag = typeof prefix === "string" && prefix.length > 0 ? prefix : "";
    return tag ? tag + "_" + hex : hex;
  }

  // ---------------------------------------------------------------------------
  // Schedule math
  // ---------------------------------------------------------------------------

  /** Parses "HH:MM" (or a minute number) into 0..1439, else null. */
  function parseTimeToMinutes(value) {
    if (typeof value === "number") {
      if (!isFinite(value)) return null;
      const minutes = Math.floor(value);
      return minutes >= 0 && minutes <= 1439 ? minutes : null;
    }
    if (typeof value !== "string") return null;
    const match = /^\s*(\d{1,2})\s*:\s*(\d{2})\s*$/.exec(value);
    if (!match) return null;
    const hours = parseInt(match[1], 10);
    const minutes = parseInt(match[2], 10);
    if (!(hours >= 0 && hours <= 23) || !(minutes >= 0 && minutes <= 59)) return null;
    return hours * 60 + minutes;
  }

  /** Formats minutes back to "HH:MM" (clamped); null when not a finite number. */
  function formatMinutesToTime(value) {
    if (typeof value !== "number" || !isFinite(value)) return null;
    const minutes = ((Math.floor(value) % 1440) + 1440) % 1440;
    const hours = Math.floor(minutes / 60);
    return (hours < 10 ? "0" : "") + hours + ":" + (minutes % 60 < 10 ? "0" : "") + (minutes % 60);
  }

  /**
   * Schedule window membership.
   *
   * Semantics (the binding decision):
   * - start inclusive, end exclusive.
   * - start > end wraps overnight (22:00–07:00 => [22:00, 24:00) ∪ [00:00, 07:00)).
   * - start === end means the window is DISABLED (never active) — not all-day.
   *   The settings page disables the schedule instead of writing an equal pair;
   *   treating it as "all-day" would silently lock users out after a typo.
   * - Invalid input (null/NaN/out of range) => false.
   */
  function windowContains(nowMinutes, start, end) {
    const now = typeof nowMinutes === "number" ? Math.floor(nowMinutes) : parseTimeToMinutes(nowMinutes);
    const from = parseTimeToMinutes(start);
    const to = parseTimeToMinutes(end);
    if (now === null || from === null || to === null) return false;
    if (from === to) return false;
    const minute = ((now % 1440) + 1440) % 1440;
    if (from < to) return minute >= from && minute < to;
    return minute >= from || minute < to;
  }

  /** Alias of windowContains with the same start-inclusive/end-exclusive semantics. */
  function isWithinSchedule(nowMinutes, startMinutes, endMinutes) {
    return windowContains(nowMinutes, startMinutes, endMinutes);
  }

  function minutesSinceMidnight(date) {
    try {
      const value = date instanceof Date ? date : new Date();
      return value.getHours() * 60 + value.getMinutes();
    } catch (error) {
      return 0;
    }
  }

  // ---------------------------------------------------------------------------
  // Idle math
  // ---------------------------------------------------------------------------

  /** autoLockMinutes -> milliseconds; a non-positive/invalid timeout means "disabled" (0). */
  function idleTimeoutMs(minutes) {
    const number = typeof minutes === "number" ? minutes : parseFloat(minutes);
    if (!isFinite(number) || number <= 0) return 0;
    return Math.floor(number * 60000);
  }

  function idleElapsedMs(now, lastActivityAt) {
    const current = typeof now === "number" && isFinite(now) ? now : Date.now();
    const last = typeof lastActivityAt === "number" && isFinite(lastActivityAt) ? lastActivityAt : current;
    return Math.max(0, current - last);
  }

  function idleExpired(now, lastActivityAt, minutes) {
    const timeout = idleTimeoutMs(minutes);
    if (timeout <= 0) return false;
    return idleElapsedMs(now, lastActivityAt) >= timeout;
  }

  // ---------------------------------------------------------------------------
  // Safe JSON helpers
  // ---------------------------------------------------------------------------

  function safeJsonParse(text, fallback) {
    const empty = fallback === undefined ? null : fallback;
    if (typeof text !== "string" || text.length === 0) return empty;
    try {
      const value = JSON.parse(text);
      return value === undefined ? empty : value;
    } catch (error) {
      return empty;
    }
  }

  function safeJsonStringify(value, fallback) {
    const empty = typeof fallback === "string" ? fallback : "null";
    try {
      const text = JSON.stringify(value);
      return typeof text === "string" ? text : empty;
    } catch (error) {
      return empty;
    }
  }

  function isPlainObject(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
  }

  function safeString(value) {
    if (typeof value === "string") return value;
    if (typeof value === "number" && isFinite(value)) return String(value);
    return "";
  }

  // ---------------------------------------------------------------------------
  // Targets: keyed by "workspace:<id>" / "session:<id>"
  // ---------------------------------------------------------------------------

  function targetKey(kind, scopeId) {
    const type = typeof kind === "string" ? kind : "";
    const id = safeString(scopeId);
    if (TARGET_KINDS.indexOf(type) === -1 || !id) return "";
    return type + TARGET_KEY_SEPARATOR + id;
  }

  function parseTargetKey(key) {
    if (typeof key !== "string") return null;
    const index = key.indexOf(TARGET_KEY_SEPARATOR);
    if (index <= 0) return null;
    const kind = key.slice(0, index);
    const id = key.slice(index + 1);
    if (TARGET_KINDS.indexOf(kind) === -1 || !id) return null;
    return { kind: kind, id: id };
  }

  /**
   * Validates and normalises one target entry; null when it cannot be used for locking.
   * Two shapes exist: an own password ({salt, hash, iterations}) and a target that
   * reuses the global password ({useGlobal: true}, no salt/hash stored).
   */
  function sanitizeTarget(entry) {
    if (!isPlainObject(entry)) return null;
    const kind = TARGET_KINDS.indexOf(entry.kind) === -1 ? "" : entry.kind;
    const id = safeString(entry.id);
    if (!kind || !id) return null;
    const useGlobal = entry.useGlobal === true;
    const salt = isHex(entry.salt) && entry.salt.length >= 2 ? safeString(entry.salt).toLowerCase() : "";
    const hash = isHex(entry.hash) && entry.hash.length >= 2 ? safeString(entry.hash).toLowerCase() : "";
    if (!useGlobal && (!salt || !hash)) return null;
    const label = safeString(entry.label) || id;
    const createdAt = typeof entry.createdAt === "number" && isFinite(entry.createdAt) ? Math.floor(entry.createdAt) : 0;
    const value = {
      kind: kind,
      id: id,
      label: label,
      salt: salt,
      hash: hash,
      iterations: normalizeIterations(entry.iterations),
      createdAt: createdAt
    };
    if (useGlobal) {
      // The global password is the credential; never keep stale salts around.
      value.salt = "";
      value.hash = "";
      value.useGlobal = true;
    }
    return {
      key: targetKey(kind, id),
      value: value
    };
  }

  /** True when the entry can lock something: it owns a password or reuses a present global one. */
  function targetIsProtected(entry, hasGlobalPassword) {
    if (!isPlainObject(entry)) return false;
    if (entry.useGlobal === true) return hasGlobalPassword === true;
    return !!(entry.salt && entry.hash);
  }

  /**
   * Parses the serialised target map. Malformed JSON or entries are ignored
   * (never throws) and the return value is always a plain object.
   */
  function parseTargets(json) {
    let raw = json;
    if (typeof raw === "string") raw = safeJsonParse(raw, null);
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    const keys = Object.keys(raw);
    for (let index = 0; index < keys.length; index += 1) {
      const key = keys[index];
      let entry = raw[key];
      if (isPlainObject(entry) && (!entry.kind || !entry.id)) {
        const parsed = parseTargetKey(key);
        if (parsed) entry = Object.assign({}, entry, { kind: entry.kind || parsed.kind, id: entry.id || parsed.id });
      }
      const sanitized = sanitizeTarget(entry);
      if (sanitized) out[sanitized.key] = sanitized.value;
    }
    return out;
  }

  /** Serialises a target map to deterministic, valid JSON (always a string). */
  function serializeTargets(targets) {
    const out = {};
    try {
      if (targets && typeof targets === "object") {
        const keys = Object.keys(targets);
        for (let index = 0; index < keys.length; index += 1) {
          const sanitized = sanitizeTarget(targets[keys[index]]);
          if (sanitized) out[sanitized.key] = sanitized.value;
        }
      }
    } catch (error) {
      return "{}";
    }
    return safeJsonStringify(out, "{}");
  }

  function getTarget(targets, kind, id) {
    const key = targetKey(kind, id);
    if (!key || !targets || typeof targets !== "object") return null;
    const entry = targets[key];
    return isPlainObject(entry) ? entry : null;
  }

  /** Immutable set: returns a new map with the entry added. */
  function setTarget(targets, entry) {
    const base = isPlainObject(targets) ? targets : {};
    const sanitized = sanitizeTarget(entry);
    const out = {};
    const keys = Object.keys(base);
    for (let index = 0; index < keys.length; index += 1) out[keys[index]] = base[keys[index]];
    if (sanitized) out[sanitized.key] = sanitized.value;
    return out;
  }

  /** Immutable remove: returns a new map without the given target. */
  function removeTarget(targets, kind, id) {
    const base = isPlainObject(targets) ? targets : {};
    const key = targetKey(kind, id);
    const out = {};
    const keys = Object.keys(base);
    for (let index = 0; index < keys.length; index += 1) {
      if (keys[index] !== key) out[keys[index]] = base[keys[index]];
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // lockState: {locked, at, clientId, reason, scope, targetId}
  // ---------------------------------------------------------------------------

  function parseLockState(json) {
    const empty = { locked: false, at: null, clientId: "", reason: null, scope: null, targetId: null };
    const raw = typeof json === "string" ? safeJsonParse(json, null) : json;
    if (!isPlainObject(raw)) return empty;
    const scope = raw.scope === "global" || raw.scope === "target" ? raw.scope : null;
    const targetId = safeString(raw.targetId) || null;
    return {
      locked: raw.locked === true,
      at: typeof raw.at === "number" && isFinite(raw.at) ? Math.floor(raw.at) : null,
      clientId: safeString(raw.clientId),
      reason: LOCK_REASONS.indexOf(raw.reason) === -1 ? null : raw.reason,
      scope: scope,
      targetId: scope === "target" ? targetId : scope === "global" ? null : targetId
    };
  }

  function serializeLockState(state) {
    const normalized = parseLockState(isPlainObject(state) ? state : {});
    return safeJsonStringify(normalized, '{"locked":false,"at":null,"clientId":"","reason":null,"scope":null,"targetId":null}');
  }

  // ---------------------------------------------------------------------------
  // Settings snapshot normalisation
  // ---------------------------------------------------------------------------

  /** Merges a (possibly partial/unknown) settings value onto DEFAULT_SETTINGS. */
  function applySettingsDefaults(value) {
    const input = isPlainObject(value) ? value : {};
    const bool = function (field, fallback) {
      return typeof input[field] === "boolean" ? input[field] : fallback;
    };
    const text = function (field, fallback) {
      return typeof input[field] === "string" ? input[field] : fallback;
    };
    const number = function (field, fallback) {
      const raw = input[field];
      return typeof raw === "number" && isFinite(raw) ? raw : fallback;
    };
    return {
      enabled: bool("enabled", DEFAULT_SETTINGS.enabled),
      globalLock: bool("globalLock", DEFAULT_SETTINGS.globalLock),
      globalHash: text("globalHash", DEFAULT_SETTINGS.globalHash),
      globalSalt: text("globalSalt", DEFAULT_SETTINGS.globalSalt),
      workspaceLock: bool("workspaceLock", DEFAULT_SETTINGS.workspaceLock),
      sessionLock: bool("sessionLock", DEFAULT_SETTINGS.sessionLock),
      targets: text("targets", DEFAULT_SETTINGS.targets),
      autoLockMinutes: Math.max(0, Math.floor(number("autoLockMinutes", DEFAULT_SETTINGS.autoLockMinutes))),
      scheduleEnabled: bool("scheduleEnabled", DEFAULT_SETTINGS.scheduleEnabled),
      scheduleStart: text("scheduleStart", DEFAULT_SETTINGS.scheduleStart),
      scheduleEnd: text("scheduleEnd", DEFAULT_SETTINGS.scheduleEnd),
      allowRemoteWhileLocked: bool("allowRemoteWhileLocked", DEFAULT_SETTINGS.allowRemoteWhileLocked),
      blurRadius: Math.max(0, Math.floor(number("blurRadius", DEFAULT_SETTINGS.blurRadius))),
      hideContentWhileLocked: bool("hideContentWhileLocked", DEFAULT_SETTINGS.hideContentWhileLocked),
      lockState: text("lockState", DEFAULT_SETTINGS.lockState)
    };
  }

  const API = {
    // constants
    PBKDF2_ITERATIONS: PBKDF2_ITERATIONS,
    SALT_BYTES: SALT_BYTES,
    HASH_BYTES: HASH_BYTES,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    TARGET_KINDS: TARGET_KINDS,
    LOCK_REASONS: LOCK_REASONS,
    // environment / bytes
    hasCrypto: hasCrypto,
    randomBytes: randomBytes,
    bytesToHex: bytesToHex,
    hexToBytes: hexToBytes,
    isHex: isHex,
    timingSafeEqualHex: timingSafeEqualHex,
    randomId: randomId,
    // password
    normalizeIterations: normalizeIterations,
    hashPassword: hashPassword,
    verifyPassword: verifyPassword,
    // schedule
    parseTimeToMinutes: parseTimeToMinutes,
    formatMinutesToTime: formatMinutesToTime,
    windowContains: windowContains,
    isWithinSchedule: isWithinSchedule,
    minutesSinceMidnight: minutesSinceMidnight,
    // idle
    idleTimeoutMs: idleTimeoutMs,
    idleElapsedMs: idleElapsedMs,
    idleExpired: idleExpired,
    // json
    safeJsonParse: safeJsonParse,
    safeJsonStringify: safeJsonStringify,
    isPlainObject: isPlainObject,
    safeString: safeString,
    // targets
    targetKey: targetKey,
    parseTargetKey: parseTargetKey,
    sanitizeTarget: sanitizeTarget,
    targetIsProtected: targetIsProtected,
    parseTargets: parseTargets,
    serializeTargets: serializeTargets,
    getTarget: getTarget,
    setTarget: setTarget,
    removeTarget: removeTarget,
    // lock state
    parseLockState: parseLockState,
    serializeLockState: serializeLockState,
    // settings
    applySettingsDefaults: applySettingsDefaults
  };

  return API;
})();

globalThis.__DSH_LOCK_CORE__ = LOCK_CORE;
