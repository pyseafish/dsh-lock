/**
 * dsh-lock - Host half.
 *
 * Contract: docs/ARCHITECTURE.md sections 3 and 5.
 *
 * The client OWNS the lock state and writes it into the volatile `lockState`
 * config field. This half only reacts: it declares the Config schema the
 * client edits, and gates Remote API access while the local app is locked and
 * `allowRemoteWhileLocked` is false.
 *
 * Why wrapping `remoteAccess.decide` is enough: the Remote gateway asks for a
 * decision on both of its non-owner paths (prepareInvocation for Remote API
 * calls and broadcastRemoteEvent for forwarded events). The upstream service
 * returns `allow` for owner principals and for the `remoteAccess/follow`
 * stream before consulting policies; we mirror that and deny only non-owner
 * decisions that are not the follow stream. In-process integrations that
 * bypass the Remote gateway are out of scope (known limitation in
 * ARCHITECTURE), but every non-owner principal that reaches the gateway is
 * covered. Wrapping is instance-level and restored on disposal.
 *
 * Every config read goes through the live volatile refs on every decision; the
 * host never caches lock state, never sees a password or hash in plaintext,
 * and never touches the filesystem or the network.
 */
import z from '@deepseek-ai/schemastery'

/** Stable plugin id; also the loader entry id and the client settings namespace. */
export const name = 'dsh-lock'

// ---------------------------------------------------------------------------
// Config contract (docs/ARCHITECTURE.md section 3).
//
// Every field is volatile: the client edits it at runtime and the loader
// delivers live { get() } refs to apply(). Names, types, defaults and
// descriptions are a hard contract with the client half - do not rename,
// retype or re-default them.
// ---------------------------------------------------------------------------
export const Config = z.object({
  enabled: z.boolean().default(true)
    .description('master switch; false = plugin inert').volatile(),
  globalLock: z.boolean().default(false)
    .description('require a password before the app can be used (startup lock)').volatile(),
  globalHash: z.string().default('')
    .description('hex PBKDF2-SHA256 of the global password (empty = no password)').volatile(),
  globalSalt: z.string().default('')
    .description('hex salt for globalHash').volatile(),
  workspaceLock: z.boolean().default(false)
    .description('enable per-workspace passwords').volatile(),
  sessionLock: z.boolean().default(false)
    .description('enable per-session passwords').volatile(),
  targets: z.string().default('{}')
    .description('JSON object map of protected targets, see below').volatile(),
  autoLockMinutes: z.number().default(0)
    .description('lock after N minutes without input; 0 = off').volatile(),
  scheduleEnabled: z.boolean().default(false)
    .description('enable the daily lock window').volatile(),
  scheduleStart: z.string().default('22:00')
    .description('window start, local time HH:MM').volatile(),
  scheduleEnd: z.string().default('07:00')
    .description('window end, local time HH:MM (may wrap past midnight)').volatile(),
  allowRemoteWhileLocked: z.boolean().default(true)
    .description('allow remote/dshgo/clawbot access while locked').volatile(),
  blurRadius: z.number().default(18)
    .description('blur strength in px for the lock overlay').volatile(),
  hideContentWhileLocked: z.boolean().default(false)
    .description('true = opaque lid instead of a translucent blur').volatile(),
  lockState: z.string().default('{}')
    .description('written by the client so the Host can gate remote access: {locked, at, clientId, reason, scope, targetId}').volatile(),
})

/** Deny answer for gated requests; frozen because it is shared by every call. */
const DENY = Object.freeze({ kind: 'deny', reason: 'dsh-lock: locked' })

/** Follow stream action, always allowed upstream (remote pages need their snapshot). */
const FOLLOW_ACTION = 'remoteAccess/follow'

/** How often the local lock state is re-read to refresh Remote snapshots. */
const POLL_MS = 1000

/** Cordis symbol returning the raw service instance behind a traceable proxy. */
const RAW_SERVICE = Symbol.for('cordis.original')

/**
 * Install the host half. Never throws: a broken host half must leave the app
 * usable (the client half is the lock UI; the host gate is best-effort).
 */
export function apply(ctx, rawConfig) {
  try {
    install(ctx, rawConfig)
  } catch {
    // Intentionally swallowed: an exception here would surface as a failed
    // plugin row, not as a lost page, but staying silent keeps the app usable.
  }
}

function install(ctx, rawConfig) {
  if (!ctx || typeof ctx !== 'object') return

  const log = createLogger(ctx)

  /** Read one volatile config field live (the loader hands us { get() } refs). */
  const get = (key, fallback) => {
    const ref = rawConfig?.[key]
    const value = ref && typeof ref.get === 'function' ? ref.get() : ref
    return value === undefined ? fallback : value
  }

  /** Parse lockState defensively; malformed JSON simply means "not locked". */
  const readLocked = () => {
    const raw = get('lockState', '{}')
    if (raw && typeof raw === 'object') return raw.locked === true
    if (typeof raw !== 'string' || raw === '') return false
    try {
      const parsed = JSON.parse(raw)
      return !!parsed && typeof parsed === 'object' && parsed.locked === true
    } catch {
      return false
    }
  }

  /** The effective gate: enabled AND remote not allowed AND locally locked. */
  const gateActive = () => {
    if (!Boolean(get('enabled', true))) return false
    if (Boolean(get('allowRemoteWhileLocked', true))) return false
    return readLocked()
  }

  /** Decide whether a remoteAccess.decide() request must be denied by us. */
  const shouldDeny = (request) => {
    try {
      if (!request || typeof request !== 'object') return false
      const principal = request.principal
      if (!principal || typeof principal !== 'object') return false
      // Owners keep full access; the follow stream is always allowed upstream.
      if (principal.kind === 'owner') return false
      const action = request.action
      if (typeof action === 'string' && (action === FOLLOW_ACTION || action.endsWith('/follow'))) return false
      return gateActive()
    } catch {
      return false
    }
  }

  // Tiny host-side status shared by the poller and the remote gate.
  // gate: last effective gate value; remote: bound service bridge, if any.
  const status = { gate: gateActive(), remote: null }

  const tick = () => {
    try {
      const active = gateActive()
      if (active === status.gate) return
      status.gate = active
      // The rule just changed: let open Remote followers re-evaluate.
      if (status.remote) status.remote.invalidate()
    } catch {
      // polling must never throw
    }
  }

  startPolling(ctx, tick)

  try {
    if (typeof ctx.inject === 'function') {
      ctx.inject(['remoteAccess'], (child) => {
        try {
          bindRemote(child, shouldDeny, status)
        } catch {
          // service shape unexpected: leave the gate off
        }
      })
    }
  } catch {
    // injection unsupported: host gate stays off
  }

  // One info line on install (at most); never per decision.
  log('host half installed')
}

/**
 * Poll lockState every second so Remote snapshots follow local lock flips.
 * Disposed with the context (the timer is unref'd so it cannot keep the
 * process alive).
 */
function startPolling(ctx, tick) {
  own(ctx, 'dsh-lock: lock-state poll', () => {
    const timer = setInterval(tick, POLL_MS)
    if (timer && typeof timer.unref === 'function') timer.unref()
    tick()
    return () => clearInterval(timer)
  })
}

/**
 * Wrap the remoteAccess.decide instance method.
 *
 * The wrapper reads the live gate on every call; everything that is not a
 * gated non-owner request is delegated to the captured original, which keeps
 * the caller's cordis shadow context intact.
 */
function bindRemote(child, shouldDeny, status) {
  if (!child || typeof child !== 'object') return
  const service = child.remoteAccess
  if (!service || typeof service !== 'object') return
  const original = service.decide
  if (typeof original !== 'function') return
  if (typeof service.invalidate !== 'function') return

  const target = rawService(service)
  const hadOwn = Object.prototype.hasOwnProperty.call(target, 'decide')
  const previous = hadOwn ? target.decide : undefined

  const decide = function dshLockDecide(request) {
    try {
      if (shouldDeny(request)) return DENY
    } catch {
      // fall through to the original behavior
    }
    return original.call(service, request)
  }

  if (!installDecide(target, service, decide)) return

  // Expose only invalidate() to the poller; the wrapper itself stays private.
  status.remote = {
    invalidate: () => {
      try {
        service.invalidate()
      } catch {
        // snapshot refresh is best-effort
      }
    },
  }

  own(child, 'dsh-lock: remote-access gate', () => () => {
    status.remote = null
    try {
      // Do not clobber a wrapper another plugin stacked on top of ours.
      if (target.decide !== decide) return
      if (hadOwn) target.decide = previous
      else delete target.decide
    } catch {
      // disposal must never throw
    }
  })

  // If we start while already locked, refresh snapshots once so open Remote
  // followers see the gate immediately instead of at the next poll.
  if (status.gate) status.remote.invalidate()
}

/** The raw service object behind cordis' traceable proxy, when available. */
function rawService(service) {
  try {
    const raw = service[RAW_SERVICE]
    if (raw && (typeof raw === 'object' || typeof raw === 'function')) return raw
  } catch {
    // fall through to the proxy itself
  }
  return service
}

/**
 * Install the wrapper as an own property of the service instance (so every
 * ctx.remoteAccess proxy sees it) and report whether that worked.
 */
function installDecide(target, service, decide) {
  try {
    target.decide = decide
    if (target.decide === decide) return true
  } catch {
    // frozen instance: try the cordis proxy path below
  }
  try {
    service.decide = decide
    return target.decide === decide || service.decide === decide
  } catch {
    return false
  }
}

/**
 * Register a setup/disposer pair with the owning context. Falls back to a
 * plain setup when the context has no effect() (defensive only; cordis
 * contexts always do).
 */
function own(ctx, label, execute) {
  try {
    if (typeof ctx.effect === 'function') {
      ctx.effect(execute, label)
      return
    }
  } catch {
    // fall through to the bare setup
  }
  try {
    execute()
  } catch {
    // ignore
  }
}

/** Best-effort logger: one info line at install, silent when no logger service. */
function createLogger(ctx) {
  try {
    const candidate = ctx.logger
    const sink = typeof candidate === 'function' ? candidate('dsh-lock') : candidate
    if (sink && typeof sink.info === 'function') {
      return (message) => {
        try {
          sink.info('[dsh-lock] ' + message)
        } catch {
          // logging must never throw
        }
      }
    }
  } catch {
    // no logger service
  }
  return () => {}
}
