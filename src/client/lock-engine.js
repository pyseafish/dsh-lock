/**
 * dsh-lock — LockEngine: the lock state machine.
 *
 * Contract: ARCHITECTURE.md §4.1 (API + state machine), §4.4 (lockState
 * persistence), §4.5 (active workspace/session services). Concatenated into
 * the client bundle after prelude.js and lock-core.js: no import/export, no
 * top-level await. Every external service (config form, sessions, workspaces)
 * is feature-detected and every callback is guarded — one escaped exception
 * takes the whole DSH page down.
 *
 * Never logs passwords, hashes or salts.
 */
const LOCK_ENGINE_CORE = (function () {
  try {
    if (typeof LOCK_CORE !== "undefined" && LOCK_CORE) return LOCK_CORE;
  } catch (error) {
    /* standalone load below */
  }
  try {
    return globalThis.__DSH_LOCK_CORE__ || null;
  } catch (error) {
    return null;
  }
})();

/** Reads the first id from a path-style route segment, e.g. "#/session/<id>". */
function lockEngineReadPathId(text, segments) {
  if (typeof text !== "string" || text.length === 0) return "";
  for (let index = 0; index < segments.length; index += 1) {
    const pattern = new RegExp("(?:^|[/#?&=])" + segments[index] + "/([A-Za-z0-9._~%-]+)");
    const match = pattern.exec(text);
    if (match && match[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch (error) {
        return match[1];
      }
    }
  }
  return "";
}

/** Reads the first present query/hash parameter from a URL-ish string. */
function lockEngineReadParam(text, names) {
  if (typeof text !== "string" || text.length === 0) return "";
  for (let index = 0; index < names.length; index += 1) {
    const pattern = new RegExp("[?&#]" + names[index] + "=([^&#]*)");
    const match = pattern.exec(text);
    if (match && match[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch (error) {
        return match[1];
      }
    }
  }
  return "";
}

class LockEngine {
  /**
   * @param {object|null} ctx cordis client root context (feature detected)
   * @param {object|null} form config form for the "dsh-lock" entry:
   *   getSnapshot() -> {status, value, base, user, revision, writable},
   *   subscribe(fn), set(field, value) -> Promise<boolean>
   */
  constructor(ctx, form) {
    this._ctx = ctx && typeof ctx === "object" ? ctx : null;
    this._form = form && typeof form === "object" ? form : null;
    this._listeners = new Set();
    this._cleanups = [];
    this._timerIds = [];
    this._targetCleanups = [];
    this._started = false;
    this._disposed = false;
    this._lastMoveAt = 0;
    this._lastActivityAt = Date.now();
    this._lastSignature = "";
    this._activeTargetKey = null;
    this._lockedTargetKey = null;
    this._unlockedTargetKeys = new Set();
    this._scheduleWasInside = false;
    this._startupEvaluated = false;
    this._lockStateWrite = null;
    this._lockStateDirty = false;
    this._targetServices = { sessions: null, workspaces: null };
    this._clientId = LockEngine._randomId("client");
    this._settings = LockEngine._defaultSettings();
    this._targets = {};
    this._state = {
      ready: false,
      locked: false,
      scope: null,
      targetId: null,
      reason: null,
      error: null,
      remote: false,
      remoteBypass: false,
      activeTarget: null,
      failures: 0,
      lockoutUntil: 0
    };
    // Read the first snapshot synchronously so the settings page can render
    // before start() resolves.
    try {
      this._readRemote();
      this._refreshFromForm();
    } catch (error) {
      /* keep defaults */
    }
  }

  // -------------------------------------------------------------------------
  // Static helpers
  // -------------------------------------------------------------------------

  static _core() {
    return LOCK_ENGINE_CORE;
  }

  static _defaultSettings() {
    const core = LockEngine._core();
    if (core && typeof core.applySettingsDefaults === "function") return core.applySettingsDefaults(null);
    return {
      enabled: false,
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
    };
  }

  static _randomId(prefix) {
    const core = LockEngine._core();
    if (core && typeof core.randomId === "function") {
      const id = core.randomId(prefix);
      if (id) return id;
    }
    return (prefix || "id") + "_" + Math.random().toString(16).slice(2, 18);
  }

  static _basename(value) {
    if (typeof value !== "string" || value.length === 0) return "";
    const parts = value.split(/[\\/]+/);
    for (let index = parts.length - 1; index >= 0; index -= 1) {
      if (parts[index]) return parts[index];
    }
    return value;
  }

  // -------------------------------------------------------------------------
  // Lifecycle
  // -------------------------------------------------------------------------

  /** Starts subscriptions, window activity listeners, timers and the startup lock check. */
  async start() {
    if (this._started) return;
    this._disposed = false;
    this._started = true;
    try {
      this._readRemote();
      this._refreshFromForm();
      this._subscribeForm();
      this._bindWindow();
      this._attachServicesFromContext();
      this._evaluateStartup();
      this._startupEvaluated = this._state.ready === true;
      this._startTimers();
      this._notify();
    } catch (error) {
      this._setError("start-failed");
    }
  }

  /** Removes every listener, timer and subscription. Idempotent. */
  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this._started = false;
    this._clearTimers();
    this._runCleanups();
    this.detachTargetServices();
    this._listeners.clear();
    this._lastSignature = "";
  }

  /**
   * @param {(state: object) => void} listener
   * @returns {() => void} unsubscribe
   */
  subscribe(listener) {
    if (typeof listener !== "function") return function () {};
    this._listeners.add(listener);
    const listeners = this._listeners;
    let active = true;
    return function unsubscribe() {
      if (!active) return;
      active = false;
      try {
        listeners.delete(listener);
      } catch (error) {
        /* ignore */
      }
    };
  }

  /** Immutable-ish snapshot for React: values are copied on every call. */
  getState() {
    const state = this._state;
    const settings = Object.assign({}, this._settings);
    const targets = {};
    try {
      const keys = Object.keys(this._targets);
      for (let index = 0; index < keys.length; index += 1) targets[keys[index]] = Object.assign({}, this._targets[keys[index]]);
    } catch (error) {
      /* ignore */
    }
    const active = state.activeTarget;
    return {
      ready: state.ready === true,
      hasGlobalPassword: this._hasGlobalPassword(),
      settings: settings,
      targets: targets,
      locked: state.locked === true,
      scope: state.scope,
      targetId: state.targetId,
      reason: state.reason,
      error: state.error,
      remote: state.remote === true,
      remoteBypass: state.remoteBypass === true,
      activeTarget: active ? { kind: active.kind, id: active.id, label: active.label } : null,
      failures: state.failures,
      lockoutUntil: state.lockoutUntil
    };
  }

  // -------------------------------------------------------------------------
  // Target services (ctx.sessions / ctx.workspaces)
  // -------------------------------------------------------------------------

  /**
   * Attaches the client services that expose the active workspace/session.
   * Called by index.js through ctx.inject(['sessions','workspaces'], ...).
   * @param {{sessions?: object, workspaces?: object}} services
   */
  attachTargetServices(services) {
    try {
      this.detachTargetServices();
      const sessions = services && services.sessions ? services.sessions : null;
      const workspaces = services && services.workspaces ? services.workspaces : null;
      this._targetServices = { sessions: sessions, workspaces: workspaces };
      this._bindTargetStore(sessions);
      this._bindTargetStore(workspaces);
      this._onTargetsChanged();
    } catch (error) {
      this._setError("target-services-failed");
    }
  }

  /** Removes the target-service subscriptions. */
  detachTargetServices() {
    const cleanups = this._targetCleanups;
    this._targetCleanups = [];
    for (let index = 0; index < cleanups.length; index += 1) {
      try {
        cleanups[index]();
      } catch (error) {
        /* ignore */
      }
    }
    this._targetServices = { sessions: null, workspaces: null };
    this._activeTargetKey = null;
    this._state.activeTarget = null;
    this._notify();
  }

  _bindTargetStore(service) {
    if (!service || typeof service !== "object") return;
    const store = service.list;
    if (!store || typeof store !== "object" || typeof store.subscribe !== "function") return;
    let unsubscribe = null;
    try {
      unsubscribe = store.subscribe(() => {
        try {
          this._onTargetsChanged();
        } catch (error) {
          /* ignore — a broken subscriber must not break the store */
        }
      });
    } catch (error) {
      return;
    }
    const cleanups = this._targetCleanups;
    cleanups.push(function () {
      try {
        if (typeof unsubscribe === "function") unsubscribe();
        else if (unsubscribe && typeof unsubscribe.dispose === "function") unsubscribe.dispose();
        else if (unsubscribe && typeof unsubscribe.unsubscribe === "function") unsubscribe.unsubscribe();
      } catch (error) {
        /* ignore */
      }
    });
  }

  _attachServicesFromContext() {
    const ctx = this._ctx;
    if (!ctx || typeof ctx.get !== "function") return;
    if (this._targetServices.sessions || this._targetServices.workspaces) return;
    let sessions = null;
    let workspaces = null;
    try {
      sessions = ctx.get("sessions") || null;
    } catch (error) {
      sessions = null;
    }
    try {
      workspaces = ctx.get("workspaces") || null;
    } catch (error) {
      workspaces = null;
    }
    if (sessions || workspaces) this.attachTargetServices({ sessions: sessions, workspaces: workspaces });
  }

  /**
   * Resolves the current protected target, in this order:
   * 1. the main-view session (row.retainedBy.mainView > 0) that has a session
   *    target password;
   * 2. the workspace owning that session when it has a workspace target
   *    password.
   * Returns null while either snapshot is not ready, when there is no main
   * session, or when nothing protected is active (§4.5).
   * @returns {{kind: "workspace"|"session", id: string, label: string}|null}
   */
  getActiveTarget() {
    try {
      const sessions = this._targetServices.sessions;
      const workspaces = this._targetServices.workspaces;
      if (!sessions || !workspaces) return this._locationTarget();
      const sessionSnapshot = this._readStoreSnapshot(sessions);
      const workspaceSnapshot = this._readStoreSnapshot(workspaces);
      if (!sessionSnapshot || !workspaceSnapshot) return null;
      if (!LockEngine._readySnapshot(sessionSnapshot) || !LockEngine._readySnapshot(workspaceSnapshot)) return null;
      const mainId = this._mainViewSessionId(sessionSnapshot);
      if (!mainId) return null;
      const sessionKey = this._targetKey("session", mainId);
      // The workspace/session scope switches are master gates: a configured
      // target only locks while its scope is enabled. A session without an
      // enabled session target still falls through to its workspace target.
      if (sessionKey && this._targets[sessionKey] && this._settings.sessionLock === true) {
        return { kind: "session", id: mainId, label: this._sessionLabel(sessionSnapshot, mainId) };
      }
      const workspace = this._owningWorkspace(workspaceSnapshot, mainId);
      if (!workspace) return null;
      const workspaceId = workspace.workspaceId || workspace.id;
      const workspaceKey = workspaceId ? this._targetKey("workspace", workspaceId) : "";
      if (!workspaceKey || !this._targets[workspaceKey] || this._settings.workspaceLock !== true) return null;
      return { kind: "workspace", id: workspaceId, label: this._workspaceLabel(workspace, workspaceId) };
    } catch (error) {
      return null;
    }
  }

  /**
   * Selectable workspaces/sessions for the settings page (per-target passwords).
   * Sorted stably, sessions capped at 200 entries.
   * @returns {{workspaces: Array<{id: string, label: string, path: string, locked: boolean}>,
   *            sessions: Array<{id: string, label: string, workspaceLabel: string, locked: boolean}>}}
   */
  listSelectableTargets() {
    const result = { workspaces: [], sessions: [] };
    try {
      const workspaces = this._targetServices.workspaces;
      const sessions = this._targetServices.sessions;
      const workspaceSnapshot = workspaces ? this._readStoreSnapshot(workspaces) : null;
      const sessionSnapshot = sessions ? this._readStoreSnapshot(sessions) : null;
      if (workspaceSnapshot) {
        const items = LockEngine._workspaceItems(workspaceSnapshot);
        for (let index = 0; index < items.length; index += 1) {
          const item = items[index];
          const id = item && (item.workspaceId || item.id);
          if (!id) continue;
          const key = this._targetKey("workspace", id);
          result.workspaces.push({
            id: id,
            label: this._workspaceLabel(item, id),
            path: typeof item.path === "string" ? item.path : "",
            locked: !!(key && this._targets[key]),
            useGlobal: !!(key && this._targets[key] && this._targets[key].useGlobal === true)
          });
        }
      }
      if (sessionSnapshot) {
        const byId = sessionSnapshot.byId && typeof sessionSnapshot.byId === "object" ? sessionSnapshot.byId : {};
        const ids = Array.isArray(sessionSnapshot.ids) ? sessionSnapshot.ids : Object.keys(byId);
        for (let index = 0; index < ids.length; index += 1) {
          if (result.sessions.length >= 200) break;
          const id = ids[index];
          if (!id) continue;
          const workspace = this._owningWorkspace(workspaceSnapshot, id);
          const workspaceId = workspace ? workspace.workspaceId || workspace.id : "";
          const key = this._targetKey("session", id);
          result.sessions.push({
            id: id,
            label: this._sessionLabel(sessionSnapshot, id),
            workspaceLabel: workspace ? this._workspaceLabel(workspace, workspaceId) : "",
            locked: !!(key && this._targets[key]),
            useGlobal: !!(key && this._targets[key] && this._targets[key].useGlobal === true)
          });
        }
      }
      const compare = function (left, right) {
        const primary = String(left.label || left.id).localeCompare(String(right.label || right.id));
        if (primary !== 0) return primary;
        return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
      };
      result.workspaces.sort(compare);
      result.sessions.sort(compare);
    } catch (error) {
      return result;
    }
    return result;
  }

  // -------------------------------------------------------------------------
  // Locking
  // -------------------------------------------------------------------------

  /**
   * Locks now when a password exists to unlock with.
   * Global password wins over the active protected target.
   * @param {"startup"|"idle"|"schedule"|"manual"|"target"} reason
   * @returns {boolean} whether the engine locked
   */
  lockNow(reason) {
    try {
      if (!this._settings || this._settings.enabled !== true) return false;
      if (this._state.remoteBypass === true) return false;
      if (this._state.locked === true) return false;
      const core = LockEngine._core();
      let label = "manual";
      if (core && Array.isArray(core.LOCK_REASONS) && core.LOCK_REASONS.indexOf(reason) !== -1) label = reason;
      else if (reason === "startup" || reason === "idle" || reason === "schedule") label = reason;
      if (this._hasGlobalPassword()) {
        this._applyLock("global", null, label);
        return true;
      }
      const active = this.getActiveTarget();
      if (active) {
        const key = this._targetKey(active.kind, active.id);
        if (key && this._targetProtected(this._targets[key])) {
          this._applyLock("target", key, label);
          return true;
        }
      }
      return false;
    } catch (error) {
      this._setError("lock-failed");
      return false;
    }
  }

  /** Resets the idle timer. Called by the overlay/activity listeners. */
  onActivity() {
    try {
      this._lastActivityAt = Date.now();
    } catch (error) {
      /* ignore */
    }
  }

  /**
   * @param {string} password
   * @returns {Promise<{ok: true}|{ok: false, error: "wrong-password"|"no-password"}>}
   */
  async tryUnlock(password) {
    try {
      if (this._state.locked !== true) return { ok: true };
      if (Date.now() < this._state.lockoutUntil) return { ok: false, error: "wrong-password" };
      const core = LockEngine._core();
      if (!core) return { ok: false, error: "no-password" };
      const candidate = typeof password === "string" ? password : "";
      const scope = this._state.scope;
      if (scope === "global") {
        if (!this._hasGlobalPassword()) return { ok: false, error: "no-password" };
        const ok = await this.verifyGlobalPassword(candidate);
        if (ok) {
          this._rememberGlobalUnlock();
          this._unlockSucceeded();
        } else this._unlockFailed();
        return ok ? { ok: true } : { ok: false, error: "wrong-password" };
      }
      if (scope === "target") {
        const key = this._lockedTargetKey;
        const entry = key ? this._targets[key] : null;
        if (!entry) {
          // The protected target disappeared while locked: never trap the user.
          this._applyUnlock();
          return { ok: true };
        }
        // A target that reuses the global password has no salt/hash of its own.
        let ok = false;
        if (entry.useGlobal !== true) ok = await core.verifyPassword(candidate, entry);
        if (!ok && this._hasGlobalPassword()) ok = await this.verifyGlobalPassword(candidate);
        if (ok) {
          this._unlockedTargetKeys.add(key);
          this._unlockSucceeded();
        } else {
          this._unlockFailed();
        }
        return ok ? { ok: true } : { ok: false, error: "wrong-password" };
      }
      this._applyUnlock();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: "wrong-password" };
    }
  }

  _unlockSucceeded() {
    this._state.failures = 0;
    this._state.lockoutUntil = 0;
    this._applyUnlock();
  }

  /**
   * The global password already unlocks every protected target (documented
   * fallback), so a successful global unlock must not immediately pop a second,
   * target-scoped prompt for the active workspace/session.
   */
  _rememberGlobalUnlock() {
    try {
      const keys = Object.keys(this._targets);
      for (let index = 0; index < keys.length; index += 1) this._unlockedTargetKeys.add(keys[index]);
    } catch (error) {
      /* ignore */
    }
  }

  _unlockFailed() {
    this._state.failures = this._state.failures + 1;
    if (this._state.failures >= 3) this._state.lockoutUntil = Date.now() + 1500;
    this._notify();
  }

  _applyLock(scope, targetKey, reason) {
    if (this._state.locked === true) return;
    this._state.locked = true;
    this._state.scope = scope === "target" ? "target" : "global";
    this._state.reason = reason || "manual";
    this._state.failures = 0;
    this._state.lockoutUntil = 0;
    if (this._state.scope === "target" && targetKey) {
      const entry = this._targets[targetKey];
      this._state.targetId = entry ? entry.id : null;
      this._lockedTargetKey = targetKey;
    } else {
      this._state.targetId = null;
      this._lockedTargetKey = null;
    }
    this._writeLockState();
    this._notify();
  }

  _applyUnlock() {
    const wasLocked = this._state.locked === true;
    this._state.locked = false;
    this._state.scope = null;
    this._state.targetId = null;
    this._state.reason = null;
    this._state.failures = 0;
    this._state.lockoutUntil = 0;
    this._lockedTargetKey = null;
    if (wasLocked) this._writeLockState();
    this._notify();
  }

  /** Persists {locked, at, clientId, reason, scope, targetId}; fire-and-forget, rate limited. */
  _writeLockState() {
    const form = this._form;
    if (!form || typeof form.set !== "function") return;
    if (this._lockStateWrite) {
      this._lockStateDirty = true;
      return;
    }
    this._lockStateDirty = false;
    const core = LockEngine._core();
    let payload;
    try {
      payload = core
        ? core.serializeLockState({
            locked: this._state.locked === true,
            at: Date.now(),
            clientId: this._clientId,
            reason: this._state.reason,
            scope: this._state.scope,
            targetId: this._state.targetId
          })
        : JSON.stringify({ locked: this._state.locked === true, at: Date.now(), clientId: this._clientId, reason: this._state.reason, scope: this._state.scope, targetId: this._state.targetId });
    } catch (error) {
      return;
    }
    const self = this;
    // Mark the write in flight BEFORE calling form.set: form.set notifies
    // subscribers synchronously, and those callbacks may request another write.
    this._lockStateWrite = true;
    const done = function () {
      self._lockStateWrite = null;
      if (self._lockStateDirty) self._writeLockState();
    };
    try {
      const result = form.set("lockState", payload);
      if (result && typeof result.then === "function") {
        this._lockStateWrite = result.then(done, done);
      } else {
        done();
      }
    } catch (error) {
      done();
    }
  }

  // -------------------------------------------------------------------------
  // Passwords and settings
  // -------------------------------------------------------------------------

  /** @returns {Promise<{salt: string, hash: string, iterations: number}|null>} */
  async hashPassword(password) {
    const core = LockEngine._core();
    if (!core) return null;
    try {
      return await core.hashPassword(password);
    } catch (error) {
      this._setError("hash-failed");
      return null;
    }
  }

  /** Sets (or clears, with "") the global password. */
  async setGlobalPassword(password) {
    try {
      const candidate = typeof password === "string" ? password : "";
      if (!candidate) {
        const clearedSalt = await this.setField("globalSalt", "");
        const clearedHash = await this.setField("globalHash", "");
        if (clearedSalt && clearedHash && this._settings.globalLock === true) await this.setField("globalLock", false);
        return !!(clearedSalt && clearedHash);
      }
      const record = await this.hashPassword(candidate);
      if (!record) return false;
      const okSalt = await this.setField("globalSalt", record.salt);
      if (!okSalt) return false;
      const okHash = await this.setField("globalHash", record.hash);
      return !!(okHash && okSalt);
    } catch (error) {
      this._setError("password-write-failed");
      return false;
    }
  }

  /** @returns {Promise<boolean>} */
  async verifyGlobalPassword(password) {
    try {
      const core = LockEngine._core();
      if (!core || !this._hasGlobalPassword()) return false;
      return await core.verifyPassword(password, {
        salt: this._settings.globalSalt,
        hash: this._settings.globalHash,
        iterations: core.PBKDF2_ITERATIONS
      });
    } catch (error) {
      return false;
    }
  }

  /**
   * Sets (empty password removes) the password for a workspace/session target.
   * @returns {Promise<boolean>}
   */
  async setTargetPassword(kind, id, label, password) {
    try {
      const key = this._targetKey(kind, id);
      if (!key) return false;
      const candidate = typeof password === "string" ? password : "";
      if (!candidate) return await this.removeTarget(kind, id);
      const core = LockEngine._core();
      if (!core) return false;
      const record = await core.hashPassword(candidate);
      if (!record) return false;
      const entry = {
        kind: kind,
        id: id,
        label: typeof label === "string" && label ? label : id,
        salt: record.salt,
        hash: record.hash,
        iterations: record.iterations,
        createdAt: Date.now()
      };
      // Keep the target unlocked for this page load: the user just set it and
      // must not be locked out of the settings page they are using.
      this._unlockedTargetKeys.add(key);
      const next = core.setTarget(this._targets, entry);
      const ok = await this.setField("targets", core.serializeTargets(next));
      if (!ok) this._unlockedTargetKeys.delete(key);
      return ok;
    } catch (error) {
      this._setError("target-write-failed");
      return false;
    }
  }

  /**
   * Protects a workspace/session with the global password instead of an own one.
   * @returns {Promise<boolean>}
   */
  async setTargetGlobalPassword(kind, id, label) {
    try {
      const key = this._targetKey(kind, id);
      if (!key) return false;
      if (!this._hasGlobalPassword()) {
        this._setError("global-password-missing");
        return false;
      }
      const core = LockEngine._core();
      if (!core) return false;
      const entry = {
        kind: kind,
        id: id,
        label: typeof label === "string" && label ? label : id,
        useGlobal: true,
        createdAt: Date.now()
      };
      // The user configures this from the settings page; keep the target open
      // for this page load so the settings page itself does not lock.
      this._unlockedTargetKeys.add(key);
      const next = core.setTarget(this._targets, entry);
      const ok = await this.setField("targets", core.serializeTargets(next));
      if (!ok) this._unlockedTargetKeys.delete(key);
      return ok;
    } catch (error) {
      this._setError("target-write-failed");
      return false;
    }
  }

  /** Removes a target password. @returns {Promise<boolean>} */
  async removeTarget(kind, id) {
    try {
      const key = this._targetKey(kind, id);
      if (!key) return false;
      const core = LockEngine._core();
      if (!core) return false;
      this._unlockedTargetKeys.delete(key);
      const next = core.removeTarget(this._targets, kind, id);
      const ok = await this.setField("targets", core.serializeTargets(next));
      if (ok && this._state.locked === true && this._state.scope === "target" && this._lockedTargetKey === key) this._applyUnlock();
      return ok;
    } catch (error) {
      this._setError("target-remove-failed");
      return false;
    }
  }

  /**
   * Writes one config field through the form.
   * @param {string} field
   * @param {unknown} value
   * @returns {Promise<boolean>}
   */
  async setField(field, value) {
    try {
      const form = this._form;
      if (!form || typeof form.set !== "function") return false;
      if (typeof field !== "string" || field.length === 0) return false;
      let result;
      try {
        result = form.set(field, value);
      } catch (error) {
        this._setError("write-failed");
        return false;
      }
      if (result && typeof result.then === "function") result = await result;
      if (result === false) return false;
      this._refreshFromForm();
      this._evaluateLocks();
      this._notify();
      return true;
    } catch (error) {
      this._setError("write-failed");
      return false;
    }
  }

  // -------------------------------------------------------------------------
  // Settings / snapshot plumbing
  // -------------------------------------------------------------------------

  _targetKey(kind, id) {
    const core = LockEngine._core();
    if (core && typeof core.targetKey === "function") return core.targetKey(kind, id);
    if ((kind !== "workspace" && kind !== "session") || typeof id !== "string" || !id) return "";
    return kind + ":" + id;
  }

  _hasGlobalPassword() {
    const core = LockEngine._core();
    const hash = this._settings ? this._settings.globalHash : "";
    if (!hash || typeof hash !== "string") return false;
    if (core && typeof core.isHex === "function") return core.isHex(hash);
    return /^[0-9a-f]+$/i.test(hash) && hash.length % 2 === 0;
  }

  /** Public mirror used by the settings page to gate the "use global password" option. */
  hasGlobalPassword() {
    return this._hasGlobalPassword();
  }

  /** Whether the workspace/session master switch for this entry is enabled. */
  _targetScopeEnabled(entry) {
    if (!entry || typeof entry !== "object") return false;
    if (entry.kind === "workspace") return this._settings.workspaceLock === true;
    if (entry.kind === "session") return this._settings.sessionLock === true;
    return false;
  }

  /** A target locks only when it owns a password or a global password is available. */
  _targetProtected(entry) {
    const core = LockEngine._core();
    if (core && typeof core.targetIsProtected === "function") return core.targetIsProtected(entry, this._hasGlobalPassword());
    if (!entry || typeof entry !== "object") return false;
    if (entry.useGlobal === true) return this._hasGlobalPassword();
    return !!(entry.salt && entry.hash);
  }

  _readSnapshot() {
    const form = this._form;
    if (!form || typeof form.getSnapshot !== "function") return null;
    try {
      const snapshot = form.getSnapshot();
      return snapshot && typeof snapshot === "object" ? snapshot : null;
    } catch (error) {
      return null;
    }
  }

  /** Re-reads settings + targets. Returns true when a settings value was applied. */
  _refreshFromForm() {
    const core = LockEngine._core();
    const snapshot = this._readSnapshot();
    if (!snapshot) {
      this._state.ready = false;
      return false;
    }
    const value = snapshot.value;
    if (!value || typeof value !== "object") {
      this._state.ready = false;
      return false;
    }
    this._settings = core && typeof core.applySettingsDefaults === "function" ? core.applySettingsDefaults(value) : Object.assign(LockEngine._defaultSettings(), value);
    this._targets = core && typeof core.parseTargets === "function" ? core.parseTargets(this._settings.targets) : {};
    this._state.ready = snapshot.status === undefined || snapshot.status === null ? true : snapshot.status === "ready";
    this._readRemote();
    return true;
  }

  _readRemote() {
    let remote = false;
    try {
      if (typeof detectRemoteClient === "function") remote = detectRemoteClient() === true;
      else remote = LockEngine._fallbackRemote();
    } catch (error) {
      remote = false;
    }
    this._state.remote = remote;
    this._state.remoteBypass = remote && this._settings && this._settings.allowRemoteWhileLocked === true;
  }

  static _fallbackRemote() {
    try {
      if (globalThis && "dshDesktop" in globalThis) return false;
      const location = globalThis && globalThis.location;
      if (!location || typeof location.hostname !== "string") {
        return typeof location === "undefined" ? false : String(location.hostname || "").length > 0;
      }
      const host = location.hostname;
      if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]" || host === "") return false;
      return true;
    } catch (error) {
      return false;
    }
  }

  _subscribeForm() {
    const form = this._form;
    if (!form || typeof form.subscribe !== "function") return;
    let unsubscribe = null;
    try {
      unsubscribe = form.subscribe(() => {
        try {
          this._onFormChanged();
        } catch (error) {
          /* ignore */
        }
      });
    } catch (error) {
      return;
    }
    this._cleanups.push(function () {
      try {
        if (typeof unsubscribe === "function") unsubscribe();
        else if (unsubscribe && typeof unsubscribe.dispose === "function") unsubscribe.dispose();
        else if (unsubscribe && typeof unsubscribe.unsubscribe === "function") unsubscribe.unsubscribe();
      } catch (error) {
        /* ignore */
      }
    });
  }

  _onFormChanged() {
    this._refreshFromForm();
    if (this._startupEvaluated !== true && this._state.ready === true) {
      this._startupEvaluated = true;
      this._evaluateStartup();
    }
    this._evaluateLocks();
    this._notify();
  }

  _bindWindow() {
    const win = typeof window !== "undefined" ? window : null;
    if (!win || typeof win.addEventListener !== "function") return;
    const quick = () => {
      this.onActivity();
    };
    const throttled = () => {
      const now = Date.now();
      if (now - this._lastMoveAt < 500) return;
      this._lastMoveAt = now;
      this.onActivity();
    };
    const bindings = [
      ["pointerdown", quick],
      ["pointermove", throttled],
      ["keydown", quick],
      ["wheel", quick],
      ["touchstart", quick]
    ];
    for (let index = 0; index < bindings.length; index += 1) {
      this._listen(win, bindings[index][0], bindings[index][1]);
    }
  }

  _listen(target, type, listener) {
    const self = this;
    const options = { passive: true, capture: true };
    const cleanup = function () {
      try {
        target.removeEventListener(type, listener, options);
      } catch (error) {
        try {
          target.removeEventListener(type, listener, true);
        } catch (inner) {
          /* ignore */
        }
      }
    };
    try {
      target.addEventListener(type, listener, options);
      this._cleanups.push(cleanup);
    } catch (error) {
      try {
        target.addEventListener(type, listener, false);
        this._cleanups.push(function () {
          try {
            target.removeEventListener(type, listener, false);
          } catch (inner) {
            /* ignore */
          }
        });
      } catch (inner) {
        /* window listener unsupported — activity still tracked through onActivity() */
      }
    }
    void self;
  }

  _runCleanups() {
    const cleanups = this._cleanups;
    this._cleanups = [];
    for (let index = 0; index < cleanups.length; index += 1) {
      try {
        cleanups[index]();
      } catch (error) {
        /* ignore */
      }
    }
  }

  _startTimers() {
    this._clearTimers();
    const setIntervalFn = typeof setInterval === "function" ? setInterval : null;
    if (!setIntervalFn) return;
    try {
      const idleId = setIntervalFn(() => {
        try {
          this._tickIdle();
        } catch (error) {
          /* ignore */
        }
      }, 5000);
      this._timerIds.push(idleId);
    } catch (error) {
      /* ignore */
    }
    try {
      const scheduleId = setIntervalFn(() => {
        try {
          this._tickSchedule();
        } catch (error) {
          /* ignore */
        }
      }, 15000);
      this._timerIds.push(scheduleId);
    } catch (error) {
      /* ignore */
    }
  }

  _clearTimers() {
    const clearIntervalFn = typeof clearInterval === "function" ? clearInterval : null;
    const ids = this._timerIds;
    this._timerIds = [];
    for (let index = 0; index < ids.length; index += 1) {
      try {
        if (clearIntervalFn) clearIntervalFn(ids[index]);
      } catch (error) {
        /* ignore */
      }
    }
  }

  // -------------------------------------------------------------------------
  // State machine
  // -------------------------------------------------------------------------

  _evaluateStartup() {
    if (this._settings.enabled !== true) return;
    if (this._state.remoteBypass === true) return;
    const inside = this._scheduleInside();
    this._scheduleWasInside = inside;
    if (!this._state.locked && this._settings.globalLock === true && this._hasGlobalPassword()) this.lockNow("startup");
    if (!this._state.locked && this._settings.scheduleEnabled === true && inside) this.lockNow("schedule");
    this._evaluateTargetLock();
  }

  /** Re-evaluates triggers after a settings/target change (never on a timer). */
  _evaluateLocks() {
    try {
      if (this._settings.enabled !== true) {
        if (this._state.locked) this._applyUnlock();
        return;
      }
      if (this._state.remoteBypass === true) {
        if (this._state.locked) this._applyUnlock();
        return;
      }
      const inside = this._scheduleInside();
      if (!this._state.locked && this._settings.scheduleEnabled === true && inside && this._scheduleWasInside !== true) {
        this.lockNow("schedule");
      }
      this._scheduleWasInside = inside;
      this._evaluateTargetLock();
    } catch (error) {
      /* never throw out of a subscription callback */
    }
  }

  /**
   * Single source of truth for "which target is active right now".
   * Remembers the key so that leaving a recently-unlocked target forgets the
   * unlock (navigation away and back must re-lock it).
   */
  _resolveActiveTarget() {
    const active = this.getActiveTarget();
    const key = active ? this._targetKey(active.kind, active.id) : null;
    if (this._activeTargetKey && this._activeTargetKey !== key) {
      this._unlockedTargetKeys.delete(this._activeTargetKey);
    }
    this._activeTargetKey = key;
    this._state.activeTarget = active;
    return key;
  }

  _evaluateTargetLock() {
    try {
      if (this._settings.enabled !== true || this._state.remoteBypass === true) return;
      const key = this._resolveActiveTarget();
      if (this._state.locked && this._state.scope === "target") {
        const lockedEntry = this._lockedTargetKey ? this._targets[this._lockedTargetKey] : null;
        if (!key || !this._lockedTargetKey || !this._targetProtected(lockedEntry) || !this._targetScopeEnabled(lockedEntry)) this._applyUnlock();
        return;
      }
      if (!key || !this._targetProtected(this._targets[key])) return;
      if (this._unlockedTargetKeys.has(key)) return;
      this._applyLock("target", key, "target");
    } catch (error) {
      /* ignore */
    }
  }

  _scheduleInside() {
    const core = LockEngine._core();
    if (!core || this._settings.scheduleEnabled !== true) return false;
    try {
      const now = core.minutesSinceMidnight(new Date());
      return core.windowContains(now, this._settings.scheduleStart, this._settings.scheduleEnd) === true;
    } catch (error) {
      return false;
    }
  }

  _tickIdle() {
    if (!this._started || this._state.locked) return;
    if (this._settings.enabled !== true || this._state.remoteBypass === true) return;
    const core = LockEngine._core();
    if (!core) return;
    const timeout = core.idleTimeoutMs(this._settings.autoLockMinutes);
    if (timeout <= 0) return;
    if (core.idleExpired(Date.now(), this._lastActivityAt, this._settings.autoLockMinutes) !== true) return;
    if (this.lockNow("idle")) this._lastActivityAt = Date.now();
  }

  _tickSchedule() {
    if (!this._started) return;
    const inside = this._scheduleInside();
    if (!this._state.locked && this._settings.enabled === true && this._settings.scheduleEnabled === true && inside && this._scheduleWasInside !== true) {
      this.lockNow("schedule");
    }
    this._scheduleWasInside = inside;
  }

  _onTargetsChanged() {
    try {
      this._resolveActiveTarget();
      if (this._started) this._evaluateTargetLock();
      this._notify();
    } catch (error) {
      /* ignore */
    }
  }

  // -------------------------------------------------------------------------
  // Service snapshot helpers
  // -------------------------------------------------------------------------

  _readStoreSnapshot(service) {
    try {
      const store = service && service.list;
      if (!store || typeof store.getSnapshot !== "function") return null;
      const snapshot = store.getSnapshot();
      return snapshot && typeof snapshot === "object" ? snapshot : null;
    } catch (error) {
      return null;
    }
  }

  static _readySnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object") return false;
    const phase = snapshot.phase;
    return phase === undefined || phase === null || phase === "ready";
  }

  _mainViewSessionId(snapshot) {
    if (!snapshot || typeof snapshot !== "object") return null;
    const byId = snapshot.byId;
    if (!byId || typeof byId !== "object") return null;
    const isMain = function (row) {
      const retained = row && row.retainedBy;
      const count = retained && typeof retained.mainView === "number" ? retained.mainView : 0;
      return count > 0;
    };
    const ids = Array.isArray(snapshot.ids) ? snapshot.ids : [];
    for (let index = 0; index < ids.length; index += 1) {
      const id = ids[index];
      const row = byId[id];
      if (isMain(row)) return row && row.id ? row.id : id;
    }
    const keys = Object.keys(byId);
    for (let index = 0; index < keys.length; index += 1) {
      const id = keys[index];
      const row = byId[id];
      if (isMain(row)) return row && row.id ? row.id : id;
    }
    return null;
  }

  static _workspaceItems(snapshot) {
    if (!snapshot || typeof snapshot !== "object") return [];
    if (Array.isArray(snapshot.workspaces)) return snapshot.workspaces;
    if (Array.isArray(snapshot.items)) return snapshot.items;
    return [];
  }

  _owningWorkspace(snapshot, sessionId) {
    if (!snapshot || typeof snapshot !== "object" || !sessionId) return null;
    const items = LockEngine._workspaceItems(snapshot);
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item || !Array.isArray(item.sessionIds)) continue;
      if (item.sessionIds.indexOf(sessionId) !== -1) return item;
    }
    return null;
  }

  _sessionLabel(snapshot, sessionId) {
    try {
      const row = snapshot && snapshot.byId ? snapshot.byId[sessionId] : null;
      if (row) {
        if (typeof row.displayTitle === "string" && row.displayTitle) return row.displayTitle;
        if (typeof row.title === "string" && row.title) return row.title;
      }
    } catch (error) {
      /* ignore */
    }
    return sessionId;
  }

  _workspaceLabel(item, workspaceId) {
    try {
      if (item && typeof item.title === "string" && item.title) return item.title;
      if (item && typeof item.path === "string" && item.path) {
        const base = LockEngine._basename(item.path);
        if (base) return base;
      }
    } catch (error) {
      /* ignore */
    }
    return workspaceId;
  }

  /** Location-based fallback when the client services are unavailable (§4.5). */
  _locationTarget() {
    try {
      const location = typeof globalThis !== "undefined" && globalThis ? globalThis.location : null;
      if (!location) return null;
      const text = [typeof location.hash === "string" ? location.hash : "", typeof location.search === "string" ? location.search : ""].join("&");
      if (!text) return null;
      const sessionId =
        lockEngineReadParam(text, ["session", "sessionId", "session_id"]) ||
        lockEngineReadPathId(text, ["session", "sessions"]);
      if (sessionId && this._targets[this._targetKey("session", sessionId)] && this._settings.sessionLock === true) {
        return { kind: "session", id: sessionId, label: sessionId };
      }
      const workspaceId =
        lockEngineReadParam(text, ["workspace", "workspaceId", "workspace_id"]) ||
        lockEngineReadPathId(text, ["workspace", "workspaces"]);
      if (workspaceId && this._targets[this._targetKey("workspace", workspaceId)] && this._settings.workspaceLock === true) {
        return { kind: "workspace", id: workspaceId, label: workspaceId };
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // Notification
  // -------------------------------------------------------------------------

  _setError(code) {
    this._state.error = code || "error";
    this._notify();
  }

  _notify() {
    let signature = "";
    try {
      signature = JSON.stringify([
        this._state.ready,
        this._state.locked,
        this._state.scope,
        this._state.targetId,
        this._state.reason,
        this._state.error,
        this._state.remote,
        this._state.remoteBypass,
        this._state.failures,
        this._state.lockoutUntil,
        this._state.activeTarget ? this._state.activeTarget.kind + ":" + this._state.activeTarget.id + ":" + this._state.activeTarget.label : "",
        this._settings,
        this._settings ? this._settings.targets : ""
      ]);
    } catch (error) {
      signature = String(Math.random());
    }
    if (signature === this._lastSignature) return;
    this._lastSignature = signature;
    let state;
    try {
      state = this.getState();
    } catch (error) {
      return;
    }
    const listeners = [];
    this._listeners.forEach(function (listener) {
      listeners.push(listener);
    });
    for (let index = 0; index < listeners.length; index += 1) {
      try {
        listeners[index](state);
      } catch (error) {
        /* a throwing subscriber must not break the engine */
      }
    }
  }
}
