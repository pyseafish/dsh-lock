# dsh-lock — architecture and implementation contract

A DSH (DeepSeek Harness) plugin that locks the app behind a password.

## 1. Requirements (from the user, m00001)

1. Optional global startup password: opening DSH requires the password before the app can be used.
2. Optionally no global password, but per-workspace and/or per-session passwords: entering such a workspace/session requires its password.
3. A setting: may remote control be used while locked? If allowed, remote / dshgo / WeChat clawbot style clients may still reach the session while the local DSH is locked.
4. Timed auto-lock: after N minutes of inactivity, and/or inside a configured daily time window.
5. A configuration UI inside DSH Settings (a new section in the Settings sidebar).
6. While locked the surface shows a blurred/dimmed layer and a password input: the whole window for the global/startup lock, only the content column for a workspace/session lock (the sidebar stays usable, so the user can switch away).
7. Publish to https://github.com/pyseafish/dsh-lock.git

Known, documented limitation: enforcement is a client-side UX lock plus a best-effort Host gate. It does NOT encrypt the profile on disk and cannot stop in-process integrations (e.g. a WeChat clawbot running Host-side) that never go through the Remote gateway. README must say this plainly.

## 2. Repo layout and file ownership

```
F:\dsh-lock\
  package.json                 (Lead)
  cordis.patch.yml             (Lead)
  lib/index.js                 (host-core)   Host half: Config schema, settings sync, remote gate
  lib/client.js                (generated)   Built single-file browser bundle, committed
  src/client/prelude.js        (Lead)        require() of React/react-dom/primitives + shared helpers
  src/client/lock-core.js      (client-ui)   DOM-free pure logic, exposed on globalThis.__DSH_LOCK_CORE__
  src/client/lock-engine.js    (client-ui)   State machine: settings, lock reasons, timers, unlock
  src/client/i18n.js           (settings-ui) LOCK_I18N = { en, zh } dictionary
  src/client/lock-overlay.js   (settings-ui) React lock overlay (blur + password box)
  src/client/settings-page.js  (settings-ui) React Settings section UI
  src/client/index.js          (Lead)        apply(ctx), inject, slot registration, wiring
  scripts/build-client.mjs     (Lead)        Concatenates src/client/*.js into lib/client.js
  scripts/check.mjs            (Lead)        Static checks on the built bundle
  scripts/install-profile.ps1  (host-core)   One-click installer for a DSH profile
  test/*.mjs                   (tests-docs)   Node test suite (no external deps)
  README.md, README.zh.md      (tests-docs)
  docs/ARCHITECTURE.md         this file (Lead)
```

Everyone edits only their own files. If a shared file must change, message the Lead.

## 3. Config schema (host Config in lib/index.js)

All fields are `z.boolean()/z.number()/z.string()` marked `.volatile()` so they are editable at runtime, persisted in the profile `cordis.patch.yml` under the loader entry id `dsh-lock`, and delivered to the Host as live `{ get() }` refs.

| field | type | default | meaning |
|---|---|---|---|
| enabled | boolean | true | master switch; false = plugin inert |
| globalLock | boolean | false | require a password before the app can be used (startup lock) |
| globalHash | string | '' | hex PBKDF2-SHA256 of the global password (empty = no password) |
| globalSalt | string | '' | hex salt for globalHash |
| workspaceLock | boolean | false | enable per-workspace passwords |
| sessionLock | boolean | false | enable per-session passwords |
| targets | string | '{}' | JSON object map of protected targets, see below |
| autoLockMinutes | number | 0 | lock after N minutes without input; 0 = off |
| scheduleEnabled | boolean | false | enable the daily lock window |
| scheduleStart | string | '22:00' | window start, local time HH:MM |
| scheduleEnd | string | '07:00' | window end, local time HH:MM (may wrap past midnight) |
| allowRemoteWhileLocked | boolean | true | allow remote/dshgo/clawbot access while locked |
| blurRadius | number | 18 | blur strength in px for the lock overlay |
| hideContentWhileLocked | boolean | false | true = opaque lid instead of a translucent blur |
| lockState | string | '{}' | written by the client so the Host can gate remote access: {locked, at, clientId, reason, scope, targetId} |

`targets` shape (JSON string; keys are `workspace:<id>` / `session:<id>`):

```json
{
  "workspace:ws_abc": { "kind": "workspace", "id": "ws_abc", "label": "my project",
                        "salt": "<hex>", "hash": "<hex>", "iterations": 210000, "createdAt": 1730000000000 },
  "session:sess_123": { "kind": "session", "id": "sess_123", "label": "release work",
                        "salt": "<hex>", "hash": "<hex>", "iterations": 210000, "createdAt": 1730000000000 },
  "workspace:ws_ci":   { "kind": "workspace", "id": "ws_ci", "label": "ci logs",
                        "useGlobal": true, "salt": "", "hash": "", "createdAt": 1730000000000 }
}
```

Password hashing (client only, WebCrypto): PBKDF2-SHA256, 210000 iterations, 16-byte random salt, output 32 bytes, hex encoded. Plaintext is never stored or sent to the Host. Empty `hash` means 'no password set for this target'.

A target can instead reuse the global password: `useGlobal: true` with `salt: ""` and `hash: ""`. Such an entry is protected only while a usable global password exists (`targetIsProtected(entry, hasGlobalPassword)` from lock-core; a stale salt/hash on a useGlobal entry is ignored). Clearing the global password keeps the entry in `targets` but stops it from locking. A target that has its own salt/hash also accepts the global password as a fallback at unlock time, and a successful global unlock remembers every configured target as unlocked for the current page load (`_rememberGlobalUnlock`), so unlocking the global prompt does not immediately raise a second target prompt.

## 4. Client bundle contract

`lib/client.js` is generated by `node scripts/build-client.mjs` from the `src/client/*.js` files in this order: prelude, lock-core, lock-engine, i18n, lock-overlay, settings-page, index. The generated file is a single `window.__ModuleLoader__.load({ id: 'dsh-lock', factory: (require) => { ... } })` call; all source files share one closure scope, so top-level declarations are visible across files. Do not use `import`/`export` in `src/client/*.js`.

Available inside the closure: `React`, `ReactDOM`, `h` (React.createElement), `primitives` (maybe undefined, resolve defensively), and `require` for other Host modules. Keep all UI styling self-contained with a single injected `<style>` element and `--dsw-*` CSS custom properties where they exist (fallback values are mandatory, e.g. `var(--dsw-color-bg, #111)`).

`src/client/index.js` exports:

```js
const NS = 'dsh-lock';
const inject = ['slots', 'locale', 'configForms'];
function apply(ctx) {
  // 1. form = ctx.configForms.get('dsh-lock')
  // 2. engine = new LockEngine(ctx, form)
  // 3. ctx.effect(() => engine.start(), () => engine.dispose())
  // 4. ctx.effect(() => mountLockOverlay(engine))          // appends its own container + React root
  // 5. ctx.effect(() => ctx.locale.register(NS, { en, zh }))
  // 6. ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
  //      name: 'settings.section', id: 'lock', order: 90, label: () => ctx.locale.bind(NS)('nav'),
  //      locale: NS, inject: () => ({ engine }), }, LockSettingsSection)));
}
```

`module.exports = { apply, inject, NS }` is produced by the build footer.

### 4.1 LockEngine (src/client/lock-engine.js) — exact API other files may rely on

```js
class LockEngine {
  constructor(ctx, form)
  async start()                     // subscribe to form, load snapshot, arm timers, resolve active target
  dispose()
  subscribe(fn)                     // returns unsubscribe; fn() called on every state change
  getState()                        // { ready, settings, targets, locked, scope, targetId, reason, error, remote, remoteBypass, hasGlobalPassword }
  // locked: boolean; scope: 'global' | 'target' | null; targetId: string | null;
  // reason: 'startup' | 'idle' | 'schedule' | 'manual' | 'target' | null;
  // remote: boolean - this browser looks like a remote client;
  // remoteBypass: boolean - remote && settings.allowRemoteWhileLocked (lock disabled here).
  lockNow(reason)                   // force lock; uses global if configured, else active protected target
  async tryUnlock(password)         // -> { ok: true } | { ok: false, error: 'wrong-password' | 'no-password' };
  //   global scope: verifies the global hash, then remembers every configured target unlocked
  //   (_rememberGlobalUnlock) so no target prompt follows immediately.
  //   target scope: a useGlobal entry has no salt/hash of its own, so it verifies the global
  //   password; an own-password entry verifies its hash first and then falls back to the
  //   global password if that fails. Success remembers that target until the user leaves it.
  async hashPassword(password)      // -> { salt, hash, iterations } (shared with settings page)
  async setGlobalPassword(password) // '' clears; writes globalSalt/globalHash
  async verifyGlobalPassword(pw)
  async setTargetPassword(kind, id, label, password) // own password; '' removes the target; writes targets JSON
  async setTargetGlobalPassword(kind, id, label)     // -> Promise<boolean>; rewrites the target as a
  //   useGlobal entry (no salt/hash) and marks it unlocked for this page load. Requires a usable
  //   global password: without one it sets error 'global-password-missing' and returns false.
  hasGlobalPassword()               // true when globalHash is non-empty valid hex (settings page gates the useGlobal option)
  listSelectableTargets()           // -> { workspaces: [{ id, label, path, locked, useGlobal }],
  //                                //      sessions: [{ id, label, workspaceLabel, locked, useGlobal }] }
  //   Powers the settings-page target pickers: never throws, empty arrays when the target services
  //   are missing, sorts by label then id, caps sessions at 200.
  removeTarget(kind, id)
  async setField(field, value)      // thin wrapper over form.set, returns boolean
  getActiveTarget()                 // -> { kind: 'workspace'|'session', id, label } | null
  onActivity()                      // internal idle tracking entry point (exposed for tests/overlay)
}
```

State machine rules:

* No password configured (global hash empty, no protected active target) => never lock, `locked` stays false.
* `remoteBypass` true => never lock (requirement 3, the 'allowed' case).
* Lock triggers: startup with globalLock+hash; idle timeout (autoLockMinutes > 0); entering the schedule window; `lockNow`; entering a protected workspace/session.
* Startup timing: the startup lock is evaluated once the config form reports `status: "ready"`. When the snapshot arrives asynchronously after `start()` (it does in the web client), `_onFormChanged` runs the startup evaluation once via the `_startupEvaluated` flag; later config changes never re-trigger it, so unlocking does not immediately re-lock.
* Idle timer: activity = pointerdown/pointermove (throttled)/keydown/wheel/touchstart on window, plus engine.onActivity(); checked every 5 s; when idle >= minutes*60000 lock (global if a global password exists, else the active protected target).
* Schedule window: checked every 15 s; a lock happens on transition into the window (and at startup if already inside). Leaving the window does NOT auto-unlock; the user may stay unlocked until the next transition.
* Target lock: when the active workspace/session becomes a protected target that is not in the in-memory unlocked set, lock with scope 'target'. A target is protected when it has its own salt/hash, or when it is a `useGlobal` entry and a global password exists (`Core.targetIsProtected`); if the last password protecting the locked target is removed while it is locked, the engine unlocks instead of trapping the user. When the user navigates away from a target it is removed from the unlocked set, so returning requires the password again.
* Successful unlock sets `locked: false` and writes `lockState` (see 4.4). A failed attempt keeps it locked and bumps a failure counter (>=3 failures => 1.5 s disable of the input, shown as text). The global password is a valid fallback for any target-scoped prompt; a successful global unlock marks every configured target unlocked for the page load.
* Wrong password must be compared in constant time over the hex digest.
* All timers are cleared in dispose(); no globals leaked besides the overlay container.

#### 4.1.1 Workspace/session scope master switches

`workspaceLock` and `sessionLock` are master switches for their scope, not just defaults for the settings UI:

* `getActiveTarget()` returns a session target only while `settings.sessionLock === true`; otherwise it falls through to the owning workspace target, which in turn is returned only while `settings.workspaceLock === true`. Switching both off makes every configured target inert without deleting the entries — `targets` keeps the hashes, so re-enabling a switch restores protection immediately.
* The locked-target branch of `_evaluateLocks()` auto-unlocks when the locked target is gone, no longer protected (`_targetProtected`, e.g. its useGlobal global password was removed) or its scope switch was turned off (`_targetScopeEnabled`). A config change must never trap the user behind a mask with no valid password.
* The location fallback `_locationTarget()` applies the same switch checks, so a URL-provided workspace/session id cannot bypass a disabled scope.
* The settings page compensates for the switch default `false`: after a successful own-password or useGlobal save it calls its internal `enableTargetScope(kind)` helper, which flips `workspaceLock`/`sessionLock` to `true` when that switch was off, so a freshly saved target password is not silently inactive. This write is best effort and never rolls back the saved target.
* Known behavior (deliberate, documented for users): a `useGlobal` target created while a global password existed keeps its entry and its `usesGlobalBadge` after the global password is removed, but it is inactive (`targetIsProtected` is false) and does not lock. It becomes effective again when a global password is set; the alternative would be a lock screen with no valid password or silently deleting the user's configuration.

Active target resolution (best effort, must never throw): prefer client services for sessions/workspaces if discoverable via `ctx.get('...')`; fall back to `globalThis.location` (hash/path query) and finally to `null`, in which case per-workspace/per-session locking only works through manual `lockNow`. `client-ui` owns this research: inspect `C:\Users\Admin\AppData\Local\Programs\DeepSeek Harness\resources\app.asar\dsh\node_modules\@deepseek-ai\dsh-client-ui-session*`, `dsh-client-ui-workspace*`, `dsh-client-layout*` for the service names and shapes and write the finding into this file's section 4.5.

### 4.2 Lock overlay (src/client/lock-overlay.js)

`function mountLockOverlay(engine)` returns an unmount function. It creates one container div appended to `document.body` (id `dsh-lock-overlay-root`), one `<style>` element (id `dsh-lock-styles`) with all plugin CSS, and one React root rendered from `engine` state via `engine.subscribe` + `useSyncExternalStore` (fallback: useEffect+useState).

Two lock scopes (documented for users in README):

| scope | trigger | surface |
|---|---|---|
| `global` | startup lock; `lockNow` when a global password exists; idle/schedule when a global password exists | the whole window: the fixed `#dsh-lock-overlay-root` layer covers sidebar and content; body/html get `dsh-lock-locked` and `--dsh-lock-blur` (blur or opaque lid); the capture-phase keydown listener blocks app input |
| `target` | entering a protected workspace/session (`reason: 'target'`) | content column only: the mask is clipped to the region right of the sidebar (width = viewport − measured sidebar right edge); the sidebar stays visible and interactive, and keydown events originating from sidebar controls pass through; body/html blur/hide classes are not applied, so the sidebar is never dimmed |

Visuals shared by both scopes: z-index 2147483000, background dim + `backdrop-filter: blur(blurRadius px)` (plus `-webkit-` prefix); when `hideContentWhileLocked`, an opaque `var(--dsw-color-bg)` layer instead. Centered card: lock icon (inline SVG), title ('DSH 已锁定' / 'DSH is locked'), subtitle with the reason and target label, password input (type=password, autofocus, Enter submits), unlock button, error text, and a hint when no password is configured ('未设置密码，请在设置中配置' — but do not lock at all in that case). A target-scoped lock renders `.dsh-lock-overlay-partial` (no border radius), `aria-modal="false"` and the `lockedTargetHint` line ('侧边栏仍可使用：切换到其他工作区或会话即可继续。'), because the sidebar — not the window — remains usable.

Sidebar measurement for target scopes: `lockMeasureSidebarRight()` walks elements with the known sidebar anchor `aria-label`s (`LOCK_SIDEBAR_ANCHORS`, both locales) plus the tallest narrow left-hand ancestor of the account menu, and returns the right edge; when no anchor is found it returns 0 (mask from the left edge, the conservative fallback). The overlay re-measures every 400 ms while a target lock is active (also on window resize) because the sidebar can collapse/expand. While locked the lock surface blocks whatever it covers and a capture-phase `keydown` listener stops events from reaching the app except within the overlay (sidebar events are exempt while partial, and the sidebar anchors are never overlaid).


While unlocked the container must render `null` (no DOM cost) but the React root may stay mounted.

### 4.2.1 Hit-testing rule (do not regress)

An earlier build shipped `#dsh-lock-overlay-root { position: fixed; inset: 0; z-index: 2147483000; pointer-events: auto; display: block }` while rendering `null` when unlocked. The result was a completely unresponsive DSH window that showed no mask: the empty, invisible, top-most layer swallowed every pointer event in the app. Discovered from a user report; the old E2E suite missed it because it clicked through `element.click()`, which bypasses hit testing.

Rules now enforced by `test/overlay-hit-test.test.mjs` and the source-level invariants in `test/static.test.mjs`:

1. `#dsh-lock-overlay-root` is `pointer-events: none` and `display: none` + `aria-hidden="true"` until a lock is active (`mountLockOverlay` creates it hidden; a `useEffect` in `LockOverlayView` toggles `display`/`aria-hidden` from `locked`).
2. Only the real lock surface captures input: `.dsh-lock-overlay { position: absolute; inset: 0; pointer-events: auto }`. `pointer-events` is inherited, so `auto` on this wrapper re-enables the whole locked dialog without touching the root.
3. Never set `pointer-events: auto` (or a non-`none` `display` while unlocked) on the portal root.
4. Partial (target-scoped) mode must not regress the same bug in the other direction: the portal root keeps `pointer-events: none` and only `.dsh-lock-overlay` re-enables input; the mask is clipped with inline `left/top/width/height` to the content column, so the sidebar stays clickable. Body/html load classes and the full-window keydown blocker are applied only when `locked && !partial`.

Verification must use real input (`Input.dispatchMouseEvent` over CDP), not `element.click()`, otherwise this class of bug is invisible to tests.

### 4.3 Settings page (src/client/settings-page.js)

React component `LockSettingsSection({ engine })` registered as a Settings sidebar section (`id: 'lock'`, order 90). Render a page that matches the native Settings look: a title row, then grouped cards. Groups and controls:

1. Master: `启用密码锁 / Enable password lock` switch (`enabled`).
2. Global password: `globalLock` switch (disabled until a usable hash exists); if no hash: password + confirm inputs and a `设置密码 / Set password` button; if a hash exists: `更改密码 / Change password` (two inputs + save) and `移除密码 / Remove password`; plus `立即锁定 / Lock now` (disabled with `lockUnavailable` while no password protects anything).
3. Workspace and session passwords: `workspaceLock` and `sessionLock` switches; target pickers built from `engine.listSelectableTargets()` (workspace label + path, session label + owning workspace label) plus `为当前工作区设置密码` / `为当前会话设置密码` buttons fed by `engine.getActiveTarget()` (disabled with a hint when there is no usable selection); a list of configured targets showing label, kind badge and mode badge (`使用全局密码 / Global password` or `单独密码 / Own password`) with a `移除` button. Opening a target form offers a two-way choice: own password (two inputs, `engine.setTargetPassword`) or reuse the global password (`engine.setTargetGlobalPassword`, disabled with `useGlobalUnavailable` when `engine.hasGlobalPassword()` is false; the saved entry has no salt/hash and unlocks with the global password). Saving a target password also turns on the matching scope master switch (`workspaceLock`/`sessionLock`) when it was off, so the new password is not silently inactive.
4. Auto-lock: `autoLockMinutes` number input (0 = off) with a hint in minutes; `scheduleEnabled` switch; `scheduleStart` and `scheduleEnd` time inputs (`type=time`).
5. Remote: `allowRemoteWhileLocked` switch with a hint explaining that turning it off also locks remote web clients (remote/dshgo) and denies non-owner Remote API calls while locked, but cannot stop Host-side in-process integrations.
6. Appearance: `blurRadius` range input 0–40 with live preview value; `hideContentWhileLocked` switch.

Every control must read from `engine.getState().settings` and write through `engine.setField(...)` / password methods, then re-render on engine notifications. Show a disabled notice while the config form is not ready (`state.ready === false`) or `form.writable === false`. Include an honest one-line footer: this is a screen lock, not disk encryption; password hashes are stored in the DSH profile config.

### 4.4 lockState sync to the Host

On every `locked` change the engine writes `lockState` = JSON.stringify({ locked, at: Date.now(), clientId, reason, scope, targetId }) via `form.set('lockState', ...)` (fire-and-forget, ignore failures). `clientId` is a random id per page load. This is what the Host gate reads; keep writes rare (state changes only).

### 4.5 Active workspace/session on the client

Finding (client packages inspected in `app.asar`): the client UI exposes the session and
workspace stores as two cordis services, `sessions` and `workspaces`. The plugin must not
require them (the lock has to work before they exist), so `src/client/index.js` attaches
them through a child fiber after startup:

```js
ctx.inject(["sessions", "workspaces"], (scope) => {
  engine.attachTargetServices({
    sessions: scope.get("sessions"),
    workspaces: scope.get("workspaces"),
  });
  return () => engine.detachTargetServices();
});
```

| service | getter | snapshot |
| --- | --- | --- |
| `sessions` | `ctx.sessions.list` | `{ phase: 'ready' \| ..., ids: string[], byId: { [sessionId]: row } }` |
| `workspaces` | `ctx.workspaces.list` | `{ phase: 'ready' \| ..., workspaces: [{ workspaceId, sessionIds: string[], path, title?, createdAt? }], archivedSessionIds: string[] }` |

* `list` is an observable snapshot: `list.getSnapshot()` returns the current value and
  `list.subscribe(fn)` returns an unsubscribe function (the engine also accepts
  `.dispose()`/`.unsubscribe()` on the returned handle). The engine subscribes to both
  and re-resolves the active target on every emission.
* Active session = the one retained by the main view:
  `Object.values(snapshot.byId).find((row) => (row.retainedBy?.mainView ?? 0) > 0)?.id`.
  Row fields: `id`, `cwd`, `blank`, optional `title`/`displayTitle`, `retainedBy.mainView`
  (a positive number means the row is shown in the main view), optional `projectionValues`.
* Owning workspace =
  `snapshot.workspaces.find((w) => w.sessionIds.includes(sessionId))?.workspaceId`.
  A session not listed by any workspace has no workspace target; `archivedSessionIds`
  is ignored for target resolution.
* Resolution precedence (implemented by `LockEngine.getActiveTarget()`): return `null`
  unless both snapshots report `phase === 'ready'`; take the main-view session; if
  `targets["session:<id>"]` exists **and `settings.sessionLock === true`** return
  `{ kind: 'session', id, label }`; otherwise, if its owning workspace has
  `targets["workspace:<id>"]` **and `settings.workspaceLock === true`**, return
  `{ kind: 'workspace', id, label }` (workspace `title`, else `basename(path)`); else `null`.
  Session targets therefore take precedence over workspace targets, and a session without
  an enabled session target falls back to its workspace target (§4.1.1). The location
  fallback applies the same two switch checks.
* Degradation: the engine never throws from these getters. While the services are
  missing (or their snapshots are not `'ready'`) it tries the location fallback —
  query/hash parameters `session`/`sessionId`/`session_id` and
  `workspace`/`workspaceId`/`workspace_id`, plus path-style `#/session/<id>` and
  `#/workspace/<id>` — but only when that id matches a configured target; otherwise
  `getActiveTarget()` returns `null` and per-workspace/session locking stays manual via
  `lockNow()` (section 4.1).

## 5. Host half (lib/index.js)

* `export const Config = z.object({...})` with every field `.volatile()` (see section 3) and matching defaults.
* `export const name = 'dsh-lock'` (optional). `export function apply(ctx, rawConfig)`:
  * Unwrap volatile refs: `const get = (k, d) => { const r = rawConfig?.[k]; const v = r && typeof r.get === 'function' ? r.get() : r; return v === undefined ? d : v; }`.
  * Read `enabled`, `allowRemoteWhileLocked`, `lockState` through `get` on every decision (never cache).
  * Optional child scope: `ctx.inject(['remoteAccess'], (ctx) => { ... })` and there wrap `ctx.remoteAccess.decide` with an instance-level function so non-owner requests are denied while locked and remote is disallowed: `{ kind: 'deny', reason: 'dsh-lock: locked' }`; call the original for all other cases; call `ctx.remoteAccess.invalidate()` on lock-state transitions (watch via a small polling interval of 1 s comparing the parsed lockState string, cleared with `ctx.effect` disposal). Must never throw when the service or methods are missing (try/catch, feature-detect).
  * Keep a tiny host-side status object and log at most one info line on install, nothing on every decision.
* No filesystem access, no network, no plaintext password handling on the Host.

Remote policy matrix (document in README):

| local state | allowRemoteWhileLocked | remote web/dshgo client | non-owner Remote API |
|---|---|---|---|
| unlocked | any | full access | allowed |
| locked | true | full access (lock overlay suppressed on remote clients) | allowed |
| locked | false | sees the lock overlay, needs the password | denied |

## 6. i18n keys (both en and zh must exist)

The authoritative dictionary is `LOCK_I18N` in `src/client/i18n.js` (currently 106 keys, `en` and `zh` with identical key sets). Namespaces, by UI area:

* chrome: `nav` (Settings sidebar label), `title`, `subtitle`;
* general: `groupGeneral`, `enabled`, `enabledHint`;
* global password: `globalTitle`, `globalHint`, `globalLockLabel`, `globalLockHint`, `globalSet`, `globalChange`, `globalRemove`, `globalNone`, `globalNotConfigured`, `lockNow`, `lockNowHint`, `lockUnavailable`, `password`, `confirm`, `save`, `cancel`, `passwordPlaceholder`, `passwordTooShort`, `passwordMismatch`, `passwordSet`, `passwordChanged`, `passwordRemoved`, `saveFailed`, `hashFailed`;
* lock screen: `lockedTitle`, `lockedGlobal`, `lockedTarget`, `lockedIdle`, `lockedSchedule`, `lockedStartup`, `lockedManual`, `lockedNoPassword`, `lockedTargetHint`, `unlock`, `verifying`, `wrongPassword`, `attemptsLeft`, `cooldown`, `remoteClientHint`;
* targets (v2): `targetsTitle`, `targetsHint`, `pickTargetHint`, `targetsWorkspace`, `targetsSession`, `targetsEmpty`, `targetsConfigured`, `setForCurrentWorkspace`, `setForCurrentSession`, `noActiveTarget`, `currentTarget`, `currentTargetLabel`, `selectWorkspace`, `selectSession`, `setTargetPassword`, `targetHasPassword`, `targetNoPassword`, `targetFormTitle`, `targetFormPasswordHint`, `targetAdded`, `targetRemoved`, `targetLabel`, `targetKind`, `targetId`, `targetPrefix`, `targetKindWorkspace`, `targetKindSession`, `workspaceLabel`, `sessionLabel`, `remove`;
* mode (v2): `modeOwn`, `useGlobalPassword`, `useGlobalPasswordHint`, `useGlobalUnavailable`, `usesGlobalBadge`, `ownPasswordBadge`, `useGlobalSaved`, `badgeSet`, `badgeUnset`;
* auto-lock: `autoLock`, `autoLockLabel`, `autoLockHint`, `autoLockOff`, `minutes`;
* schedule: `schedule`, `scheduleHint`, `scheduleEnableLabel`, `scheduleStart`, `scheduleEnd`;
* remote: `remote`, `remoteLabel`, `remoteHint`;
* appearance: `appearance`, `appearanceHint`, `blur`, `blurHint`, `hideContent`, `hideContentHint`;
* footer/readiness: `footer`, `notReady`, `readOnly`.

Use `t = ctx.locale.bind(NS)`. `scripts/check.mjs` fails the build when the `en`/`zh` key sets differ or when a `t('key')` used in `lock-overlay.js`, `settings-page.js`, `index.js` or `i18n.js` is missing from either dictionary.

## 7. Build, test, verify

* `node scripts/build-client.mjs` -> regenerates `lib/client.js`; must end with a `node --check`-style syntax validation and a size report.
* `node scripts/check.mjs` -> asserts the bundle registers id `dsh-lock`, exports apply/inject, contains no `import` statements, no `console.log`, no `TODO`, contains the overlay/settings mount points and compiles as one script; cross-file it verifies i18n `en`/`zh` parity, that every `t('key')` exists, and that every `engine.<method>()` called from the UI exists on `LockEngine`.
* `node --test` -> 53 tests in 7 files: lock-core (hash/verify incl. an independent `node:crypto` PBKDF2 vector, constant-time compare, time-window math incl. wrap-around, target parsing/serialization incl. `useGlobal` entries and `targetIsProtected`, lockState JSON), engine startup timing (engine-startup.test.mjs), target passwords and the useGlobal/global-fallback matrix (target-passwords.test.mjs), workspace/session master-switch gating incl. the location fallback and the settings auto-enable contract (target-scope-gating.test.mjs), overlay hit-testing rules (overlay-hit-test.test.mjs), and static bundle/source checks (bundle.test.mjs, static.test.mjs). (`node --test test/` fails on Node 24 — keep the bare form.)
* Host smoke test: create a scratch profile, install the plugin bundle, then `dsh --profile <name> --dump-config` must print the `dsh-lock` entry without errors. Boot `dsh web` on a spare port for a runtime check when practical.
* Manual UI check: install in the desktop profile with `scripts/install-profile.ps1 -Restart`, then confirm the Settings > 密码锁 page renders and the overlay locks/unlocks.
* End-to-end UI check (used for the 0.1.1 fixes): scratch profile (`dsh --profile locktest --from-default-profile web --dump-config`), install the plugin, boot `dsh --profile locktest --no-open --port 9412` and open the printed token URL in headless Chrome with `--remote-debugging-port`. Drive it over CDP with real mouse events: dismiss the preview dialog, open the account menu, Settings > 密码锁, type a password into both fields and click `设置密码`, enable `启动时要求输入全局密码`, click `立即锁定`, assert `#dsh-lock-overlay-root` gets `display: block`, `.dsh-lock-overlay` has `pointer-events: auto` and `backdrop-filter: blur(18px)`, enter a wrong password (error text with attempts left) then the right one, assert the overlay unmounts and clicks reach the app again; finally reload and assert the startup lock appears. The persisted values show up in the scratch profile's `cordis.patch.yml`.

## 8. Conventions

* Plain Node >=22 JS, no build toolchain, no runtime dependencies beyond the Host-provided modules.
* `src/client/*.js` files are concatenated: no `import`/`export`, no top-level `await`, no name collisions, use `const`/`function` declarations only.
* Wrap every external service access in feature detection; a missing service must degrade gracefully, never break the DSH page (one throw kills the whole client).
* Never log passwords, hashes or salts.
* Style with `--dsw-*` tokens plus fallbacks; dark mode is the default target, light must not be broken.

## 9. Open questions

* Exact client API for the active workspace/session (client-ui research; section 4.5).
* Whether wrapping `remoteAccess.decide` is enough to deny remote owner peers (host-core research: inspect Peer/principal shape for network transports; still ship the best-effort gate).
* Whether the desktop Profile allows a third-party plugin to register a Settings section (it should: ui-settings-models does exactly this).
