// dsh-lock browser entry (source: src/client/index.js)
// Registers the Settings section, mounts the lock overlay and starts the engine.
//
// The overlay is mounted before anything else so a configured startup password
// covers the app as early as the client plugin can run. Session/Workspace
// services (ctx.sessions, ctx.workspaces) are attached through a child fiber so
// the lock does not delay itself waiting for them.

const LOCK_ENTRY_ID = "dsh-lock";
const inject = ["slots", "locale", "configForms"];

function lockAttachTargetServices(ctx, engine) {
  try {
    ctx.inject(["sessions", "workspaces"], (scope) => {
      const sessions = scope.get("sessions");
      const workspaces = scope.get("workspaces");
      engine.attachTargetServices({ sessions, workspaces });
      return () => engine.detachTargetServices();
    });
  } catch (error) {
    console.warn("[dsh-lock] session services unavailable, per-target lock falls back to manual:", error);
  }
}

function apply(ctx) {
  let form;
  try {
    form = ctx.configForms.get(LOCK_ENTRY_ID);
  } catch (error) {
    console.warn("[dsh-lock] config form unavailable:", error);
    return;
  }

  const engine = new LockEngine(ctx, form);

  // Mount the overlay first: it renders nothing until the engine reports a lock.
  ctx.effect(() => mountLockOverlay(engine), LOCK_ENTRY_ID + ":overlay");

  ctx.effect(() => {
    engine.start();
    return () => engine.dispose();
  }, LOCK_ENTRY_ID + ":engine");

  lockAttachTargetServices(ctx, engine);

  try {
    ctx.effect(() => ctx.locale.register(LOCK_NS, LOCK_I18N), LOCK_ENTRY_ID + ":locale");
  } catch (error) {
    console.warn("[dsh-lock] locale registration failed:", error);
  }

  try {
    ctx.effect(
      () =>
        ctx.slots.inject("settings.section", () =>
          ctx.slots.register(
            {
              name: "settings.section",
              id: "lock",
              order: 90,
              label: () => ctx.locale.bind(LOCK_NS)("nav"),
              locale: LOCK_NS,
              inject: () => ({ engine }),
            },
            LockSettingsSection,
          ),
        ),
      LOCK_ENTRY_ID + ":settings-section",
    );
  } catch (error) {
    console.warn("[dsh-lock] settings section registration failed:", error);
  }
}
