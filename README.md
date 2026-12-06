# dsh-lock — a password lock for DeepSeek Harness

Put a password in front of [DeepSeek Harness](https://github.com/pyseafish): require a password when DSH opens, lock automatically when you step away, and protect individual workspaces or sessions. While locked, the app is blurred and the password never leaves your machine except as a salted hash.

> This is a **screen lock**: it keeps other people from using an already-unlocked DSH session. It is **not disk encryption** and does not encrypt the profile directory. See [Security notes and limitations](#security-notes-and-limitations).

## Features

- **Global startup password** — DSH opens to a lock screen and stays locked until the password is entered.
- **Per-workspace / per-session passwords** — protect a specific workspace or session; it locks on entry and requires the password again when you come back.
- **Idle auto-lock** — lock after N minutes without keyboard/mouse input (0 = off).
- **Daily time window** — lock during a fixed local-time window such as 22:00–07:00, including windows that cross midnight.
- **Blurred lock screen** — frosted-glass blur with adjustable radius, or an opaque cover that hides content completely.
- **Remote policy switch** — choose whether remote web / dshgo / WeChat clawbot clients may still reach DSH while it is locked locally.
- **Settings → Lock page** — every option lives in a new Settings sidebar section; no file editing needed.
- **English and Chinese UI**, following the DSH language.

## Install

You must **fully quit and reopen** DSH Desktop after installing (closing the window is not enough).

### Option A: DSH Settings → Plugins (when that panel is available)

1. Open **Settings → Plugins** (not every DSH build exposes it).
2. Choose **Add plugin**:
   - local folder: `F:\dsh-lock`;
   - or repository: `github:pyseafish/dsh-lock`.
3. Enable the plugin, then fully quit and reopen DSH.

### Option B: one-line PowerShell installer (desktop profile)

From the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-profile.ps1
```

The script first backs up the profile's `package.json` to `package.json.dsh-lock.bak`, then adds this directory as a `link:` dependency, appends the package to `dsh.profile.bundles`, and creates a directory link under the profile's `node_modules` (a junction on Windows). Useful flags:

```powershell
... -File .\scripts\install-profile.ps1 -Profile desktop   # default profile is desktop
... -File .\scripts\install-profile.ps1 -WhatIf            # preview only, no writes
... -File .\scripts\install-profile.ps1 -Restart           # quit and relaunch DSH afterwards
... -File .\scripts\install-profile.ps1 -DshHome D:\dsh    # non-default DSH home
... -File .\scripts\install-profile.ps1 -PluginDir ...     # non-default plugin directory (repo root by default)
```

There is no uninstall switch: remove the `dsh-lock` dependency and bundle entry from the profile's `package.json`, delete the `node_modules\dsh-lock` link (or restore `package.json.dsh-lock.bak`), then reopen DSH.

### Option C: manual link

1. In the profile manifest (`%USERPROFILE%\.dsh\profiles\desktop\package.json`), add to `dependencies`:

   ```json
   "dsh-lock": "link:F:/dsh-lock"
   ```

2. Append `"dsh-lock"` to the same file's `dsh.profile.bundles` array.
3. Create the directory link (Windows, elevated cmd):

   ```bat
   mklink /J "%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-lock" "F:\dsh-lock"
   ```

4. Fully quit and reopen DSH. The plugin's own `cordis.patch.yml` injects the loader row; you do not need to edit the profile's patch file.

## Quick start

1. Open **Settings → Lock**.
2. Enter and confirm a password under **Global password**, then click **Set password**.
3. Turn on **Enable password lock** and **Ask for the global password at startup**.
4. Click **Lock now** to verify: the app blurs and only the password unlocks it.

## Settings reference

| Setting | Default | Effect |
|---|---|---|
| Enable password lock `enabled` | on | Master switch; off makes the plugin inert |
| Ask for the global password at startup `globalLock` | off | Ask for the global password when DSH starts |
| Global password `globalHash`/`globalSalt` | empty | PBKDF2-SHA256 hash and salt of the global password; empty = not set. Do not edit by hand |
| Workspace passwords `workspaceLock` | off | Allow a separate password for the active workspace |
| Session passwords `sessionLock` | off | Allow a separate password for the active session |
| Protected targets `targets` | `{}` | JSON map of configured workspace/session passwords (salt + hash); maintained by the UI |
| Lock after inactivity `autoLockMinutes` | 0 | Lock after N minutes without input; 0 = off |
| Lock window `scheduleEnabled` | off | Enable the daily lock window |
| Window start `scheduleStart` | 22:00 | Local HH:MM, start is inclusive |
| Window end `scheduleEnd` | 07:00 | Local HH:MM, end is exclusive; start > end wraps past midnight |
| Allow remote access while locked `allowRemoteWhileLocked` | on | Whether remote clients keep working while DSH is locked (see matrix) |
| Blur strength `blurRadius` | 18 | Lock-screen blur strength, 0–40 px |
| Hide content completely `hideContentWhileLocked` | off | Opaque cover instead of a translucent blur |
| Lock state `lockState` | `{}` | Lock status written back by the client for the Host remote gate; read-only |

## Remote access policy

While DSH is locked, remote clients (remote web, dshgo, WeChat clawbot, …) behave according to **Allow remote while locked**:

| Local state | Allow remote while locked | Remote web / dshgo | Non-owner Remote API |
|---|---|---|---|
| Unlocked | any | full access | allowed |
| Locked | on | full access (no lock screen on the remote client) | allowed |
| Locked | off | sees the lock screen, needs the password | denied (`dsh-lock: locked`) |

## Security notes and limitations

- **A screen lock is not disk encryption.** It stops someone from using an already-unlocked DSH session; anyone who can read the profile directory, the filesystem, or the disk image is not affected by it.
- Passwords are never stored or sent in plaintext: the client derives **PBKDF2-SHA256 (210,000 iterations, 16-byte random salt, 32-byte output)** and the profile's `cordis.patch.yml` only stores the salt and hash.
- The remote gate is **best effort**: the Host denies non-owner requests through the Remote gateway only when `allowRemoteWhileLocked` is off and the local client has reported a locked state. It depends on the client-written `lockState` and is not mandatory server-side authentication.
- **Host-side in-process integrations cannot be blocked** (for example a WeChat clawbot running as a Host plugin): those calls never pass through the Remote gateway.
- **Forgot the password / want to remove the lock:** delete the `dsh-lock` entry from the profile configuration, reset `cordis.patch.yml` (and clear the related DSH page localStorage if needed) to drop the lock settings. Anyone able to edit those files could bypass this lock anyway — rely on OS accounts and disk encryption for the real security boundary.

## Development

```powershell
node scripts\build-client.mjs   # concatenate src/client/*.js into lib/client.js
node scripts\check.mjs          # static checks on the built bundle
node --test                     # node:test suite (no external dependencies)
```

The runtime has no third-party dependencies; it only uses the React / ReactDOM / primitives provided by DSH.

Source layout:

| Path | Contents |
|---|---|
| `src/client/prelude.js` | shared require, React.createElement alias, style injection, helpers |
| `src/client/lock-core.js` | pure logic: hashing/verification, time windows, target and lock-state parsing (unit-testable in Node) |
| `src/client/lock-engine.js` | state machine: settings, lock reasons, timers, unlock |
| `src/client/i18n.js` | English and Chinese strings |
| `src/client/lock-overlay.js` | lock-screen React components and the `#dsh-lock-overlay-root` container |
| `src/client/settings-page.js` | Settings → Lock page |
| `src/client/index.js` | `apply(ctx)` and slot/locale/configForms wiring |
| `lib/index.js` | Host Config schema and remote-access gate |
| `lib/client.js` | generated bundle (committed) |
| `scripts/install-profile.ps1` | one-click installer for a DSH profile |
| `test/*.test.mjs` | node:test suite |

## License

MIT © 2026 pyseafish
