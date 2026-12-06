// dsh-lock browser entry (source: src/client/index.js)
// Registers the Settings section, mounts the lock overlay and starts the engine.

const LOCK_ENTRY_ID = "dsh-lock";
const inject = ["slots", "locale", "configForms"];

function apply(ctx) {
  let form;
  try {
    form = ctx.configForms.get(LOCK_ENTRY_ID);
  } catch (error) {
    console.warn("[dsh-lock] config form unavailable:", error);
    return;
  }

  const engine = new LockEngine(ctx, form);

  ctx.effect(() => {
    engine.start();
    return () => engine.dispose();
  }, LOCK_ENTRY_ID + ":engine");

  ctx.effect(() => mountLockOverlay(engine), LOCK_ENTRY_ID + ":overlay");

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
