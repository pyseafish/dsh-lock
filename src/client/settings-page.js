// dsh-lock settings page (source: src/client/settings-page.js)
// Rendered inside the native DSH Settings panel as the "Password lock" section.
// Plain concatenated script: React and h() come from the prelude scope, no JSX.

const LOCK_SETTINGS_MIN_PASSWORD = 4;

const LOCK_SETTINGS_CSS = [
  ".dsh-lp-root{display:flex;flex-direction:column;width:100%;max-width:720px;padding:8px 0 32px;color:var(--dsw-alias-label-primary,#1f2329);font-size:14px;line-height:22px;box-sizing:border-box}",
  ".dsh-lp-root,.dsh-lp-root *{box-sizing:border-box}",
  ".dsh-lp-head{display:flex;flex-direction:column;gap:6px;padding:4px 2px 18px}",
  ".dsh-lp-title{margin:0;font-size:18px;font-weight:600;line-height:26px;color:var(--dsw-alias-label-primary,#1f2329)}",
  ".dsh-lp-sub{margin:0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary,#4e5969)}",
  ".dsh-lp-body{display:flex;flex-direction:column;gap:16px}",
  ".dsh-lp-card{background:var(--dsw-alias-bg-layer-2,#f7f8fa);border:.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.06));border-radius:var(--dsw-radius-panel,16px);overflow:hidden}",
  ".dsh-lp-card-head{padding:14px 16px 12px}",
  ".dsh-lp-card-title{margin:0;font-size:14px;font-weight:600;line-height:22px;color:var(--dsw-alias-label-primary,#1f2329)}",
  ".dsh-lp-card-desc{margin:3px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4e5969)}",
  ".dsh-lp-rows{display:flex;flex-direction:column}",
  ".dsh-lp-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 16px;min-height:56px;border-top:.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.06))}",
  ".dsh-lp-row-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}",
  ".dsh-lp-row-label{font-size:14px;line-height:22px;color:var(--dsw-alias-label-primary,#1f2329)}",
  ".dsh-lp-row-desc{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4e5969)}",
  ".dsh-lp-row-control{flex:0 0 auto;display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;max-width:72%}",
  ".dsh-lp-inline{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}",
  ".dsh-lp-subhead{padding:14px 16px 6px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#4e5969)}",
  ".dsh-lp-switch{position:relative;flex:none;width:36px;height:20px;padding:0;border:0;border-radius:999px;background:var(--dsw-alias-interactive-bg-hover,rgba(15,23,42,.18));cursor:pointer;transition:background .15s ease;font-family:inherit}",
  '.dsh-lp-switch:after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s ease}',
  '.dsh-lp-switch[aria-checked="true"]{background:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}',
  '.dsh-lp-switch[aria-checked="true"]:after{transform:translateX(16px)}',
  ".dsh-lp-switch:disabled{opacity:.4;cursor:default}",
  ".dsh-lp-input,.dsh-lp-select{height:32px;border:.5px solid var(--dsw-alias-border-l2,rgba(0,0,0,.1));border-radius:var(--dsw-radius-sm,8px);background:var(--dsw-alias-bg-layer-1,#fff);color:inherit;padding:0 10px;font-size:13px;line-height:18px;font-family:inherit;outline:none;min-width:0;transition:border-color .15s ease}",
  ".dsh-lp-input:focus,.dsh-lp-select:focus{border-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lp-input:disabled,.dsh-lp-select:disabled{opacity:.5}",
  ".dsh-lp-select{cursor:pointer}",
  ".dsh-lp-number{width:96px;text-align:right}",
  ".dsh-lp-time{width:116px}",
  ".dsh-lp-unit{font-size:12px;color:var(--dsw-alias-label-secondary,#4e5969);white-space:nowrap}",
  ".dsh-lp-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:32px;padding:0 12px;border-radius:var(--dsw-radius-sm,8px);border:.5px solid transparent;font-size:13px;line-height:18px;font-weight:500;font-family:inherit;cursor:pointer;white-space:nowrap;transition:background .15s ease,border-color .15s ease,opacity .15s ease}",
  ".dsh-lp-btn:disabled{opacity:.45;cursor:default}",
  ".dsh-lp-btn-primary{background:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6);border-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6);color:#fff}",
  ".dsh-lp-btn-primary:hover:not(:disabled){opacity:.9}",
  ".dsh-lp-btn-secondary{background:var(--dsw-alias-bg-layer-1,#fff);border-color:var(--dsw-alias-border-l2,rgba(0,0,0,.1));color:var(--dsw-alias-label-primary,#1f2329)}",
  ".dsh-lp-btn-secondary:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(15,23,42,.06))}",
  ".dsh-lp-btn-danger{background:transparent;border-color:rgba(229,72,77,.45);color:var(--dsw-alias-state-error-primary,#e5484d)}",
  ".dsh-lp-btn-danger:hover:not(:disabled){background:rgba(229,72,77,.08)}",
  ".dsh-lp-btn-sm{height:28px;padding:0 10px;font-size:12px;border-radius:6px}",
  ".dsh-lp-badge{display:inline-flex;align-items:center;height:18px;padding:0 7px;border-radius:999px;font-size:11px;line-height:18px;font-weight:500;background:var(--dsw-alias-interactive-bg-hover,rgba(15,23,42,.06));color:var(--dsw-alias-label-secondary,#4e5969);white-space:nowrap}",
  ".dsh-lp-badge-brand{background:rgba(65,118,230,.12);color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lp-badge-ok{background:rgba(26,127,55,.12);color:var(--dsw-alias-state-success-primary,#1a7f37)}",
  ".dsh-lp-panel{margin:4px 16px 14px;padding:14px;background:var(--dsw-alias-bg-layer-1,#fff);border:.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.06));border-radius:var(--dsw-radius-md,12px);display:flex;flex-direction:column;gap:10px}",
  ".dsh-lp-panel-title{margin:0;font-size:13px;font-weight:600;line-height:20px;color:var(--dsw-alias-label-primary,#1f2329)}",
  ".dsh-lp-panel-hint{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4e5969)}",
  ".dsh-lp-pickrow{display:flex;flex-wrap:wrap;gap:8px;padding:0 16px 12px}",
  ".dsh-lp-pickrow .dsh-lp-select{flex:1 1 170px;min-width:0;max-width:100%}",
  ".dsh-lp-fields{display:flex;gap:8px;flex-wrap:wrap}",
  ".dsh-lp-fields>.dsh-lp-input{flex:1 1 150px;min-width:0}",
  ".dsh-lp-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
  ".dsh-lp-seg{display:inline-flex;align-items:center;gap:2px;padding:2px;background:var(--dsw-alias-interactive-bg-hover,rgba(15,23,42,.06));border-radius:var(--dsw-radius-sm,8px);align-self:flex-start}",
  ".dsh-lp-seg-btn{height:26px;padding:0 10px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary,#4e5969);font-size:12px;line-height:18px;font-weight:500;font-family:inherit;cursor:pointer}",
  '.dsh-lp-seg-btn[aria-pressed="true"]{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);box-shadow:0 1px 2px rgba(0,0,0,.08)}',
  ".dsh-lp-seg-btn:disabled{opacity:.45;cursor:default}",
  ".dsh-lp-msg{margin:0;font-size:12px;line-height:18px}",
  ".dsh-lp-msg-ok{color:var(--dsw-alias-state-success-primary,#1a7f37)}",
  ".dsh-lp-msg-err{color:var(--dsw-alias-state-error-primary,#e5484d)}",
  ".dsh-lp-notice{display:flex;align-items:flex-start;padding:8px 12px;border-radius:var(--dsw-radius-sm,8px);font-size:12px;line-height:18px}",
  ".dsh-lp-notice-ok{background:rgba(26,127,55,.1);color:var(--dsw-alias-state-success-primary,#1a7f37)}",
  ".dsh-lp-notice-err{background:rgba(229,72,77,.1);color:var(--dsw-alias-state-error-primary,#e5484d)}",
  ".dsh-lp-targets{display:flex;flex-direction:column;max-height:240px;overflow-y:auto;border-top:.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.06))}",
  ".dsh-lp-target{display:flex;align-items:center;gap:8px;padding:10px 16px;min-width:0;border-bottom:.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.06))}",
  ".dsh-lp-target:last-child{border-bottom:0}",
  ".dsh-lp-target-label{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:20px}",
  ".dsh-lp-empty{margin:0;padding:14px 16px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4e5969);border-top:.5px solid var(--dsw-alias-border-l1,rgba(0,0,0,.06));border-radius:0}",
  ".dsh-lp-range{width:150px;max-width:100%;accent-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lp-value{min-width:40px;text-align:right;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4e5969);font-variant-numeric:tabular-nums}",
  ".dsh-lp-loading{margin:0;padding:32px 2px;font-size:13px;color:var(--dsw-alias-label-secondary,#4e5969)}",
  ".dsh-lp-footer{margin:4px 0 0;padding:0 2px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#4e5969)}",
  "@media (max-width:560px){.dsh-lp-row{flex-wrap:wrap;align-items:flex-start}.dsh-lp-row-control{max-width:100%;width:100%;justify-content:flex-start}.dsh-lp-inline{justify-content:flex-start}}",
].join("\n");

if (typeof lockAppendStyles === "function") {
  try {
    lockAppendStyles(LOCK_SETTINGS_CSS);
  } catch (error) {
    /* styling is best effort, never break the settings page */
  }
}

function lockSettingsTry(fn, fallback) {
  try {
    return fn();
  } catch (error) {
    return fallback;
  }
}

function lockSettingsText(props) {
  if (props && typeof props.t === "function") {
    return function (key, params) {
      try {
        const text = props.t(key, params);
        if (text === undefined || text === null) return lockI18nT(key, params);
        return String(text);
      } catch (error) {
        return lockI18nT(key, params);
      }
    };
  }
  return lockI18nT;
}

function lockSettingsNumber(value, fallback, min, max) {
  return lockClamp(lockNum(value, fallback), min, max);
}

function lockSettingsTime(value, fallback) {
  return typeof value === "string" && /^\d{2}:\d{2}$/.test(value) ? value : fallback;
}

function lockSettingsWritable(engine, state) {
  if (state && state.writable === false) return false;
  return lockSettingsTry(function () {
    const form = engine && engine.form;
    if (!form || typeof form.getSnapshot !== "function") return true;
    const snapshot = form.getSnapshot();
    return !(snapshot && snapshot.writable === false);
  }, true);
}

function lockSettingsHasGlobal(engine, settings) {
  const fromEngine = lockSettingsTry(function () {
    if (!engine || typeof engine.hasGlobalPassword !== "function") return null;
    return engine.hasGlobalPassword() === true;
  }, null);
  if (typeof fromEngine === "boolean") return fromEngine;
  const hash = settings && settings.globalHash;
  return typeof hash === "string" && hash.length > 0;
}

function lockSettingsActiveTarget(engine) {
  return lockSettingsTry(function () {
    if (!engine || typeof engine.getActiveTarget !== "function") return null;
    const active = engine.getActiveTarget();
    if (!active || typeof active !== "object" || active.id === undefined || active.id === null) return null;
    const kind = active.kind === "session" ? "session" : active.kind === "workspace" ? "workspace" : "";
    if (!kind) return null;
    return {
      kind: kind,
      id: String(active.id),
      label: active.label ? String(active.label) : String(active.id),
    };
  }, null);
}

function lockSettingsSelectable(engine) {
  const empty = { workspaces: [], sessions: [] };
  return lockSettingsTry(function () {
    if (!engine || typeof engine.listSelectableTargets !== "function") return empty;
    const list = engine.listSelectableTargets();
    if (!list || typeof list !== "object") return empty;
    const normalize = function (items, kind) {
      const out = [];
      if (!Array.isArray(items)) return out;
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        if (!item || typeof item !== "object" || item.id === undefined || item.id === null) continue;
        const id = String(item.id);
        if (!id) continue;
        out.push({
          kind: kind,
          id: id,
          label: item.label ? String(item.label) : id,
          secondary: kind === "session" && item.workspaceLabel
            ? String(item.workspaceLabel)
            : item.path ? String(item.path) : "",
          locked: item.locked === true,
          useGlobal: item.useGlobal === true,
        });
      }
      return out;
    };
    return {
      workspaces: normalize(list.workspaces, "workspace"),
      sessions: normalize(list.sessions, "session"),
    };
  }, empty);
}

function lockSettingsValidate(password, confirm, min) {
  const limit = typeof min === "number" && min > 0 ? min : LOCK_SETTINGS_MIN_PASSWORD;
  const value = typeof password === "string" ? password : "";
  if (value.length < limit) return { ok: false, key: "passwordTooShort", params: { min: limit } };
  if (value !== (typeof confirm === "string" ? confirm : "")) return { ok: false, key: "passwordMismatch" };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// React components
// ---------------------------------------------------------------------------

function LockSettingsSwitch(props) {
  return h("button", {
    type: "button",
    role: "switch",
    "aria-checked": props.checked === true ? "true" : "false",
    "aria-label": typeof props.label === "string" ? props.label : undefined,
    className: "dsh-lp-switch",
    disabled: props.disabled === true,
    onClick: typeof props.onChange === "function" ? props.onChange : undefined,
  });
}

function LockSettingsBadge(props) {
  const tone = props.tone === "brand" || props.tone === "ok" ? props.tone : "";
  return h("span", { className: "dsh-lp-badge" + (tone ? " dsh-lp-badge-" + tone : "") }, props.children);
}

function LockSettingsRow(props) {
  return h("div", { className: "dsh-lp-row" },
    h("div", { className: "dsh-lp-row-main" },
      h("div", { className: "dsh-lp-row-label" }, props.label),
      props.desc ? h("p", { className: "dsh-lp-row-desc" }, props.desc) : null
    ),
    h("div", { className: "dsh-lp-row-control" }, props.control)
  );
}

function LockSettingsCard(props) {
  return h("section", { className: "dsh-lp-card" },
    h("header", { className: "dsh-lp-card-head" },
      h("h3", { className: "dsh-lp-card-title" }, props.title),
      props.desc ? h("p", { className: "dsh-lp-card-desc" }, props.desc) : null
    ),
    h("div", { className: "dsh-lp-rows" }, props.children)
  );
}

function LockSettingsMsg(props) {
  if (!props.msg || typeof props.t !== "function") return null;
  const ok = props.msg.type === "ok";
  return h("p", {
    className: "dsh-lp-msg " + (ok ? "dsh-lp-msg-ok" : "dsh-lp-msg-err"),
    role: ok ? undefined : "alert",
  }, props.t(props.msg.key, props.msg.params));
}

function lockSettingsSubscribe(engine, callback) {
  try {
    if (engine && typeof engine.subscribe === "function") {
      const dispose = engine.subscribe(callback);
      return function () {
        try {
          if (typeof dispose === "function") dispose();
          else if (dispose && typeof dispose.dispose === "function") dispose.dispose();
          else if (dispose && typeof dispose.unsubscribe === "function") dispose.unsubscribe();
        } catch (error) {
          /* ignore */
        }
      };
    }
  } catch (error) {
    /* ignore */
  }
  return function () {};
}

function lockSettingsUseSyncStore(engine) {
  const subscribe = React.useCallback
    ? React.useCallback(function (callback) { return lockSettingsSubscribe(engine, callback); }, [engine])
    : function (callback) { return lockSettingsSubscribe(engine, callback); };
  const snapshot = React.useCallback
    ? React.useCallback(function () { return lockStableState(engine); }, [engine])
    : function () { return lockStableState(engine); };
  return React.useSyncExternalStore(subscribe, snapshot);
}

function lockSettingsUseLegacyStore(engine) {
  const initial = lockStableState(engine);
  const pair = React.useState(initial);
  const snapshot = pair[0];
  const setSnapshot = pair[1];
  React.useEffect(function () {
    let dispose = lockSettingsSubscribe(engine, function () {
      try {
        setSnapshot(lockStableState(engine));
      } catch (error) {
        /* ignore */
      }
    });
    try {
      setSnapshot(lockStableState(engine));
    } catch (error) {
      /* ignore */
    }
    return function () {
      try {
        if (typeof dispose === "function") dispose();
      } catch (error) {
        /* ignore */
      }
    };
  }, [engine]);
  return snapshot;
}

const lockSettingsUseEngineState = typeof React.useSyncExternalStore === "function"
  ? lockSettingsUseSyncStore
  : lockSettingsUseLegacyStore;

function LockSettingsSection(props) {
  const t = lockSettingsText(props);
  const engine = props && props.engine && typeof props.engine === "object" ? props.engine : null;
  const state = lockSettingsUseEngineState(engine);
  const settings = lockReadSettings(state);
  const targets = lockTargetList(state);

  const noticePair = React.useState(null);
  const notice = noticePair[0];
  const setNotice = noticePair[1];
  const busyPair = React.useState("");
  const busyField = busyPair[0];
  const setBusyField = busyPair[1];
  const globalOpenPair = React.useState(false);
  const globalOpen = globalOpenPair[0];
  const setGlobalOpen = globalOpenPair[1];
  const globalPwPair = React.useState("");
  const globalPw = globalPwPair[0];
  const setGlobalPw = globalPwPair[1];
  const globalPw2Pair = React.useState("");
  const globalPw2 = globalPw2Pair[0];
  const setGlobalPw2 = globalPw2Pair[1];
  const globalBusyPair = React.useState(false);
  const globalBusy = globalBusyPair[0];
  const setGlobalBusy = globalBusyPair[1];
  const globalMsgPair = React.useState(null);
  const globalMsg = globalMsgPair[0];
  const setGlobalMsg = globalMsgPair[1];
  const formPair = React.useState(null);
  const form = formPair[0];
  const setForm = formPair[1];
  const targetBusyPair = React.useState(false);
  const targetBusy = targetBusyPair[0];
  const setTargetBusy = targetBusyPair[1];
  const targetMsgPair = React.useState(null);
  const targetMsg = targetMsgPair[0];
  const setTargetMsg = targetMsgPair[1];
  const removeBusyPair = React.useState("");
  const removeBusy = removeBusyPair[0];
  const setRemoveBusy = removeBusyPair[1];
  const blurDraftPair = React.useState(null);
  const blurDraft = blurDraftPair[0];
  const setBlurDraft = blurDraftPair[1];
  const autoDraftPair = React.useState(null);
  const autoDraft = autoDraftPair[0];
  const setAutoDraft = autoDraftPair[1];
  const pickPair = React.useState("");
  const pickWorkspace = pickPair[0];
  const setPickWorkspace = pickPair[1];
  const pickSessionPair = React.useState("");
  const pickSession = pickSessionPair[0];
  const setPickSession = pickSessionPair[1];

  const ready = !!(state && state.ready === true);
  const readOnly = !lockSettingsWritable(engine, state);
  const hasGlobal = lockSettingsHasGlobal(engine, settings);
  const canUseGlobal = hasGlobal && !!(engine && typeof engine.setTargetGlobalPassword === "function");
  const activeTarget = lockSettingsActiveTarget(engine);
  const selectable = lockSettingsSelectable(engine);
  const autoMinutes = Math.round(lockSettingsNumber(settings.autoLockMinutes, 0, 0, 1440));
  const autoValue = autoDraft === null ? String(autoMinutes) : autoDraft;
  const blurRadius = Math.round(lockSettingsNumber(settings.blurRadius, 18, 0, 60));
  const blurShown = blurDraft === null ? blurRadius : blurDraft;
  const scheduleEnabled = settings.scheduleEnabled === true;
  const scheduleStart = lockSettingsTime(settings.scheduleStart, "22:00");
  const scheduleEnd = lockSettingsTime(settings.scheduleEnd, "07:00");

  const flash = function (type, key, params) {
    setNotice({ type: type === "ok" ? "ok" : "err", key: key, params: params || null });
  };

  const commitField = function (field, value) {
    if (!engine || typeof engine.setField !== "function") {
      flash("err", "saveFailed");
      return Promise.resolve(false);
    }
    let operation;
    try {
      operation = engine.setField(field, value);
    } catch (error) {
      flash("err", "saveFailed");
      return Promise.resolve(false);
    }
    return Promise.resolve(operation).then(function (result) {
      if (result === false) flash("err", "saveFailed");
      return result !== false;
    }).catch(function () {
      flash("err", "saveFailed");
      return false;
    });
  };

  const commitFieldBusy = function (field, value) {
    setBusyField(field);
    const done = function () {
      setBusyField("");
    };
    return commitField(field, value).then(done, done);
  };

  const toggleField = function (field, fallback) {
    if (readOnly) return;
    commitFieldBusy(field, !lockBool(settings[field], fallback));
  };

  const openGlobalForm = function () {
    setGlobalMsg(null);
    setGlobalPw("");
    setGlobalPw2("");
    setGlobalOpen(true);
  };

  const closeGlobalForm = function () {
    if (globalBusy) return;
    setGlobalOpen(false);
    setGlobalMsg(null);
    setGlobalPw("");
    setGlobalPw2("");
  };

  const submitGlobalPassword = function () {
    if (readOnly || globalBusy) return;
    const check = lockSettingsValidate(globalPw, globalPw2, LOCK_SETTINGS_MIN_PASSWORD);
    if (!check.ok) {
      setGlobalMsg({ type: "err", key: check.key, params: check.params });
      return;
    }
    const hadGlobal = hasGlobal;
    setGlobalBusy(true);
    setGlobalMsg(null);
    let operation;
    try {
      operation = engine && typeof engine.setGlobalPassword === "function"
        ? engine.setGlobalPassword(globalPw)
        : Promise.resolve(false);
    } catch (error) {
      setGlobalBusy(false);
      setGlobalMsg({ type: "err", key: "hashFailed" });
      return;
    }
    Promise.resolve(operation).then(function (result) {
      setGlobalBusy(false);
      if (result === false) {
        setGlobalMsg({ type: "err", key: "saveFailed" });
        return;
      }
      setGlobalOpen(false);
      setGlobalPw("");
      setGlobalPw2("");
      flash("ok", hadGlobal ? "passwordChanged" : "passwordSet");
    }).catch(function () {
      setGlobalBusy(false);
      setGlobalMsg({ type: "err", key: "hashFailed" });
    });
  };

  const removeGlobalPassword = function () {
    if (readOnly || globalBusy || !engine || typeof engine.setGlobalPassword !== "function") return;
    setGlobalBusy(true);
    setGlobalMsg(null);
    let operation;
    try {
      operation = engine.setGlobalPassword("");
    } catch (error) {
      setGlobalBusy(false);
      flash("err", "saveFailed");
      return;
    }
    Promise.resolve(operation).then(function (result) {
      setGlobalBusy(false);
      if (result === false) {
        flash("err", "saveFailed");
        return;
      }
      setGlobalOpen(false);
      flash("ok", "passwordRemoved");
    }).catch(function () {
      setGlobalBusy(false);
      flash("err", "saveFailed");
    });
  };

  const runLockNow = function () {
    if (readOnly) return;
    const locked = lockSettingsTry(function () {
      if (!engine || typeof engine.lockNow !== "function") return false;
      return engine.lockNow("manual") !== false;
    }, false);
    if (!locked) flash("err", hasGlobal || targets.length > 0 ? "lockUnavailable" : "globalNotConfigured");
  };

  const findTargetEntry = function (kind, id) {
    for (let index = 0; index < targets.length; index += 1) {
      if (targets[index].kind === kind && targets[index].id === id) return targets[index];
    }
    return null;
  };

  const openTargetForm = function (kind, id, label) {
    if (readOnly || id === undefined || id === null || id === "") return;
    const existing = findTargetEntry(kind, String(id));
    setTargetMsg(null);
    setForm({
      kind: kind === "session" ? "session" : "workspace",
      id: String(id),
      label: label ? String(label) : String(id),
      mode: existing && existing.useGlobal && canUseGlobal ? "global" : "own",
      pw: "",
      pw2: "",
    });
  };

  const closeTargetForm = function () {
    if (targetBusy) return;
    setForm(null);
    setTargetMsg(null);
  };

  const setFormMode = function (mode) {
    if (!form) return;
    if (mode === "global" && !canUseGlobal) return;
    setTargetMsg(null);
    setForm({
      kind: form.kind,
      id: form.id,
      label: form.label,
      mode: mode === "global" ? "global" : "own",
      pw: "",
      pw2: "",
    });
  };

  const updateFormPassword = function (field, value) {
    if (!form) return;
    setForm({
      kind: form.kind,
      id: form.id,
      label: form.label,
      mode: form.mode,
      pw: field === "pw" ? value : form.pw,
      pw2: field === "pw2" ? value : form.pw2,
    });
  };

  // Saving a target password turns on the master switch of its scope;
  // otherwise the freshly saved password would silently do nothing because
  // both scope switches default to off.
  const enableTargetScope = function (kind) {
    try {
      if (!engine || typeof engine.setField !== "function" || typeof engine.getState !== "function") return null;
      const snapshot = engine.getState() || {};
      const settings = snapshot.settings || {};
      const field = kind === "workspace" ? "workspaceLock" : "sessionLock";
      if (settings[field] === true) return null;
      return engine.setField(field, true);
    } catch (error) {
      return null;
    }
  };

  const submitTargetPassword = function () {
    if (!form || readOnly || targetBusy) return;
    const currentForm = form;
    if (currentForm.mode === "global") {
      if (!canUseGlobal || typeof engine.setTargetGlobalPassword !== "function") {
        setTargetMsg({ type: "err", key: "useGlobalUnavailable" });
        return;
      }
      setTargetBusy(true);
      setTargetMsg(null);
      let operation;
      try {
        operation = engine.setTargetGlobalPassword(currentForm.kind, currentForm.id, currentForm.label);
      } catch (error) {
        setTargetBusy(false);
        setTargetMsg({ type: "err", key: "saveFailed" });
        return;
      }
      Promise.resolve(operation).then(function (result) {
        setTargetBusy(false);
        if (result === false) {
          setTargetMsg({ type: "err", key: "saveFailed" });
          return;
        }
        setForm(null);
        const scopeOp = enableTargetScope(currentForm.kind);
        const done = function () {
          flash("ok", "useGlobalSaved", {
            kind: t(currentForm.kind === "workspace" ? "targetKindWorkspace" : "targetKindSession"),
          });
        };
        if (scopeOp && typeof scopeOp.then === "function") scopeOp.then(done, done);
        else done();
      }).catch(function () {
        setTargetBusy(false);
        setTargetMsg({ type: "err", key: "saveFailed" });
      });
      return;
    }
    const check = lockSettingsValidate(currentForm.pw, currentForm.pw2, LOCK_SETTINGS_MIN_PASSWORD);
    if (!check.ok) {
      setTargetMsg({ type: "err", key: check.key, params: check.params });
      return;
    }
    const existing = findTargetEntry(currentForm.kind, currentForm.id);
    setTargetBusy(true);
    setTargetMsg(null);
    let operation;
    try {
      operation = engine.setTargetPassword(currentForm.kind, currentForm.id, currentForm.label, currentForm.pw);
    } catch (error) {
      setTargetBusy(false);
      setTargetMsg({ type: "err", key: "hashFailed" });
      return;
    }
    Promise.resolve(operation).then(function (result) {
      setTargetBusy(false);
      if (result === false) {
        setTargetMsg({ type: "err", key: "saveFailed" });
        return;
      }
      setForm(null);
      const scopeOp = enableTargetScope(currentForm.kind);
      const done = function () {
        flash("ok", existing ? "passwordChanged" : "targetAdded");
      };
      if (scopeOp && typeof scopeOp.then === "function") scopeOp.then(done, done);
      else done();
    }).catch(function () {
      setTargetBusy(false);
      setTargetMsg({ type: "err", key: "hashFailed" });
    });
  };

  const removeTargetEntry = function (kind, id) {
    if (readOnly || !engine || typeof engine.removeTarget !== "function") return;
    const key = kind + ":" + id;
    setRemoveBusy(key);
    let operation;
    try {
      operation = engine.removeTarget(kind, id);
    } catch (error) {
      setRemoveBusy("");
      flash("err", "saveFailed");
      return;
    }
    Promise.resolve(operation).then(function (result) {
      setRemoveBusy("");
      if (result === false) {
        flash("err", "saveFailed");
        return;
      }
      if (form && form.kind === kind && form.id === id) setForm(null);
      flash("ok", "targetRemoved");
    }).catch(function () {
      setRemoveBusy("");
      flash("err", "saveFailed");
    });
  };

  const handlePick = function (kind, value) {
    if (kind === "workspace") setPickWorkspace("");
    else setPickSession("");
    if (!value) return;
    const list = kind === "workspace" ? selectable.workspaces : selectable.sessions;
    for (let index = 0; index < list.length; index += 1) {
      if (list[index].id === value) {
        openTargetForm(kind, list[index].id, list[index].label);
        return;
      }
    }
  };

  const commitBlur = function () {
    if (blurDraft === null) return;
    const value = Math.round(lockClamp(blurDraft, 0, 60));
    setBlurDraft(null);
    commitFieldBusy("blurRadius", value);
  };

  const commitAutoLock = function () {
    if (autoDraft === null) return;
    const value = Math.round(lockClamp(autoDraft, 0, 1440));
    setAutoDraft(null);
    commitFieldBusy("autoLockMinutes", value);
  };

  const button = function (label, variant, onClick, disabled, title, key) {
    const className = "dsh-lp-btn"
      + (variant === "primary" ? " dsh-lp-btn-primary"
        : variant === "danger" ? " dsh-lp-btn-danger"
          : " dsh-lp-btn-secondary")
      + (variant === "danger" ? " dsh-lp-btn-sm" : "");
    return h("button", {
      key: key || label,
      type: "button",
      className: className,
      onClick: onClick,
      disabled: disabled === true,
      title: typeof title === "string" ? title : undefined,
    }, label);
  };

  const passwordInput = function (value, onChange, placeholder, disabled, key) {
    return h("input", {
      key: key,
      className: "dsh-lp-input",
      type: "password",
      autoComplete: "new-password",
      placeholder: placeholder,
      "aria-label": placeholder,
      value: value,
      disabled: disabled === true,
      onChange: onChange,
    });
  };

  const timeInput = function (value, onChange, disabled, key) {
    return h("input", {
      key: key,
      className: "dsh-lp-input dsh-lp-time",
      type: "time",
      value: value,
      disabled: disabled === true,
      onChange: onChange,
    });
  };

  const head = h("header", { className: "dsh-lp-head" },
    h("h2", { className: "dsh-lp-title" }, t("title")),
    h("p", { className: "dsh-lp-sub" }, t("subtitle"))
  );

  if (!ready) {
    return h("div", { className: "dsh-lp-root" }, head, h("p", { className: "dsh-lp-loading" }, t("notReady")));
  }

  const globalStatus = h("div", { className: "dsh-lp-inline" },
    hasGlobal ? h(LockSettingsBadge, { key: "badge", tone: "ok" }, t("badgeSet")) : null,
    globalOpen ? null : (hasGlobal
      ? [
          button(t("globalChange"), "secondary", openGlobalForm, readOnly || globalBusy, t("globalChange"), "change"),
          button(t("globalRemove"), "danger", removeGlobalPassword, readOnly || globalBusy, t("globalRemove"), "remove"),
        ]
      : [button(t("globalSet"), "primary", openGlobalForm, readOnly, t("globalSet"), "set")]),
    globalOpen ? null : button(t("lockNow"), "secondary", runLockNow, readOnly || (!hasGlobal && targets.length === 0), t("lockNowHint"), "locknow")
  );

  const globalPanel = globalOpen ? h("div", { key: "global-panel", className: "dsh-lp-panel" },
    h("p", { className: "dsh-lp-panel-title" }, hasGlobal ? t("globalChange") : t("globalSet")),
    h("p", { className: "dsh-lp-panel-hint" }, t("targetFormPasswordHint", { min: LOCK_SETTINGS_MIN_PASSWORD })),
    h("div", { className: "dsh-lp-fields" },
      passwordInput(globalPw, function (event) {
        setGlobalPw(event && event.target ? String(event.target.value) : "");
      }, t("password"), readOnly || globalBusy, "global-pw"),
      passwordInput(globalPw2, function (event) {
        setGlobalPw2(event && event.target ? String(event.target.value) : "");
      }, t("confirm"), readOnly || globalBusy, "global-pw2")
    ),
    h(LockSettingsMsg, { msg: globalMsg, t: t }),
    h("div", { className: "dsh-lp-actions" },
      button(t("save"), "primary", submitGlobalPassword, readOnly || globalBusy, null, "global-save"),
      button(t("cancel"), "secondary", closeGlobalForm, globalBusy, null, "global-cancel")
    )
  ) : null;

  const generalCard = h(LockSettingsCard, { key: "general", title: t("groupGeneral") },
    h(LockSettingsRow, {
      key: "enabled",
      label: t("enabled"),
      desc: t("enabledHint"),
      control: h(LockSettingsSwitch, {
        label: t("enabled"),
        checked: settings.enabled !== false,
        disabled: readOnly || busyField === "enabled",
        onChange: function () {
          toggleField("enabled", true);
        },
      }),
    })
  );

  const globalCard = h(LockSettingsCard, {
    key: "global",
    title: t("globalTitle"),
    desc: t("globalHint"),
  },
    h(LockSettingsRow, {
      key: "status",
      label: t("password"),
      desc: hasGlobal ? null : t("globalNone"),
      control: globalStatus,
    }),
    h(LockSettingsRow, {
      key: "startup",
      label: t("globalLockLabel"),
      control: h(LockSettingsSwitch, {
        label: t("globalLockLabel"),
        checked: settings.globalLock === true,
        disabled: readOnly || !hasGlobal,
        onChange: function () {
          toggleField("globalLock", false);
        },
      }),
    }),
    globalPanel
  );

  const targetRows = targets.length === 0
    ? h("p", { key: "targets-empty", className: "dsh-lp-empty" }, t("targetsEmpty"))
    : h("div", { key: "targets-list", className: "dsh-lp-targets" }, targets.map(function (target) {
        return h("div", { key: target.key, className: "dsh-lp-target" },
          h("span", { className: "dsh-lp-target-label", title: target.label }, target.label),
          h(LockSettingsBadge, { key: "kind" }, t(target.kind === "workspace" ? "workspaceLabel" : "sessionLabel")),
          h(LockSettingsBadge, { key: "mode", tone: target.useGlobal ? "brand" : "" },
            target.useGlobal ? t("usesGlobalBadge") : t("ownPasswordBadge")),
          button(t("remove"), "danger", function () {
            removeTargetEntry(target.kind, target.id);
          }, readOnly || removeBusy === target.key, null, "remove-" + target.key)
        );
      }));

  const activeIsWorkspace = !!(activeTarget && activeTarget.kind === "workspace");
  const activeIsSession = !!(activeTarget && activeTarget.kind === "session");
  const quickControls = h("div", { className: "dsh-lp-inline" },
    button(t("setForCurrentWorkspace"), "secondary", function () {
      if (activeTarget) openTargetForm("workspace", activeTarget.id, activeTarget.label);
    }, readOnly || !activeIsWorkspace, null, "current-workspace"),
    button(t("setForCurrentSession"), "secondary", function () {
      if (activeTarget) openTargetForm("session", activeTarget.id, activeTarget.label);
    }, readOnly || !activeIsSession, null, "current-session")
  );

  const optionSuffix = function (item) {
    if (!item.locked) return "";
    return " · " + (item.useGlobal ? t("usesGlobalBadge") : t("targetHasPassword"));
  };

  const pickControls = h("div", { key: "pick-row", className: "dsh-lp-pickrow" },
    h("select", {
      key: "pick-workspace",
      className: "dsh-lp-select",
      value: pickWorkspace,
      disabled: readOnly,
      "aria-label": t("selectWorkspace"),
      onChange: function (event) {
        handlePick("workspace", event && event.target ? String(event.target.value) : "");
      },
    },
      h("option", { value: "" }, t("selectWorkspace")),
      selectable.workspaces.map(function (item) {
        return h("option", { key: item.kind + ":" + item.id, value: item.id }, item.label + optionSuffix(item));
      })
    ),
    h("select", {
      key: "pick-session",
      className: "dsh-lp-select",
      value: pickSession,
      disabled: readOnly,
      "aria-label": t("selectSession"),
      onChange: function (event) {
        handlePick("session", event && event.target ? String(event.target.value) : "");
      },
    },
      h("option", { value: "" }, t("selectSession")),
      selectable.sessions.map(function (item) {
        return h("option", { key: item.kind + ":" + item.id, value: item.id },
          (item.secondary ? item.secondary + " / " : "") + item.label + optionSuffix(item));
      })
    )
  );

  const targetKindText = function (kind) {
    return t(kind === "workspace" ? "targetKindWorkspace" : "targetKindSession");
  };

  const targetFormPanel = form ? h("div", { key: "target-panel", className: "dsh-lp-panel" },
    h("p", { className: "dsh-lp-panel-title" }, t("targetFormTitle", { label: form.label })),
    h("div", { className: "dsh-lp-seg", role: "group", "aria-label": t("targetFormTitle", { label: form.label }) },
      h("button", {
        key: "seg-own",
        type: "button",
        className: "dsh-lp-seg-btn",
        "aria-pressed": form.mode === "own" ? "true" : "false",
        disabled: targetBusy,
        onClick: function () {
          setFormMode("own");
        },
      }, t("modeOwn")),
      h("button", {
        key: "seg-global",
        type: "button",
        className: "dsh-lp-seg-btn",
        "aria-pressed": form.mode === "global" ? "true" : "false",
        disabled: targetBusy || !canUseGlobal,
        onClick: function () {
          setFormMode("global");
        },
      }, t("useGlobalPassword"))
    ),
    canUseGlobal ? null : h("p", { key: "global-unavailable", className: "dsh-lp-panel-hint" }, t("useGlobalUnavailable")),
    form.mode === "global"
      ? h("p", { className: "dsh-lp-panel-hint" },
          canUseGlobal
            ? t("useGlobalPasswordHint", { kind: targetKindText(form.kind) })
            : t("useGlobalUnavailable"))
      : h("div", null,
          h("p", { className: "dsh-lp-panel-hint" }, t("targetFormPasswordHint", { min: LOCK_SETTINGS_MIN_PASSWORD })),
          h("div", { className: "dsh-lp-fields" },
            passwordInput(form.pw, function (event) {
              updateFormPassword("pw", event && event.target ? String(event.target.value) : "");
            }, t("password"), targetBusy, "target-pw"),
            passwordInput(form.pw2, function (event) {
              updateFormPassword("pw2", event && event.target ? String(event.target.value) : "");
            }, t("confirm"), targetBusy, "target-pw2")
          )
        ),
    h(LockSettingsMsg, { msg: targetMsg, t: t }),
    h("div", { className: "dsh-lp-actions" },
      button(t("save"), "primary", submitTargetPassword, targetBusy || (form.mode === "global" && !canUseGlobal), null, "target-save"),
      button(t("cancel"), "secondary", closeTargetForm, targetBusy, null, "target-cancel")
    )
  ) : null;

  const targetsCard = h(LockSettingsCard, {
    key: "targets",
    title: t("targetsTitle"),
    desc: t("targetsHint"),
  },
    h(LockSettingsRow, {
      key: "workspace-lock",
      label: t("targetsWorkspace"),
      control: h(LockSettingsSwitch, {
        label: t("targetsWorkspace"),
        checked: settings.workspaceLock === true,
        disabled: readOnly || busyField === "workspaceLock",
        onChange: function () {
          toggleField("workspaceLock", false);
        },
      }),
    }),
    h(LockSettingsRow, {
      key: "session-lock",
      label: t("targetsSession"),
      control: h(LockSettingsSwitch, {
        label: t("targetsSession"),
        checked: settings.sessionLock === true,
        disabled: readOnly || busyField === "sessionLock",
        onChange: function () {
          toggleField("sessionLock", false);
        },
      }),
    }),
    h(LockSettingsRow, {
      key: "current-target",
      label: t("currentTargetLabel"),
      desc: activeTarget ? t("currentTarget", { label: activeTarget.label }) : t("noActiveTarget"),
      control: quickControls,
    }),
    h("div", { key: "pick-sub", className: "dsh-lp-subhead" }, t("pickTargetHint")),
    pickControls,
    h("div", { key: "subhead", className: "dsh-lp-subhead" }, t("targetsConfigured")),
    targetRows,
    targetFormPanel
  );

  const autoCard = h(LockSettingsCard, { key: "auto", title: t("autoLock"), desc: t("autoLockHint") },
    h(LockSettingsRow, {
      key: "minutes",
      label: t("autoLockLabel"),
      control: h("div", { className: "dsh-lp-inline" },
        h("input", {
          className: "dsh-lp-input dsh-lp-number",
          type: "number",
          min: 0,
          max: 1440,
          step: 1,
          value: autoValue,
          disabled: readOnly || busyField === "autoLockMinutes",
          "aria-label": t("autoLockLabel"),
          onChange: function (event) {
            setAutoDraft(event && event.target ? String(event.target.value) : "0");
          },
          onBlur: commitAutoLock,
          onKeyDown: function (event) {
            if (event && event.key === "Enter") {
              event.preventDefault();
              commitAutoLock();
            }
          },
        }),
        h("span", { className: "dsh-lp-unit" }, autoMinutes === 0 && autoDraft === null ? t("autoLockOff") : t("minutes"))
      ),
    })
  );

  const scheduleCard = h(LockSettingsCard, { key: "schedule", title: t("schedule"), desc: t("scheduleHint") },
    h(LockSettingsRow, {
      key: "schedule-enable",
      label: t("scheduleEnableLabel"),
      control: h(LockSettingsSwitch, {
        label: t("scheduleEnableLabel"),
        checked: scheduleEnabled,
        disabled: readOnly || busyField === "scheduleEnabled",
        onChange: function () {
          toggleField("scheduleEnabled", false);
        },
      }),
    }),
    h(LockSettingsRow, {
      key: "schedule-start",
      label: t("scheduleStart"),
      control: timeInput(scheduleStart, function (event) {
        commitFieldBusy("scheduleStart", event && event.target ? String(event.target.value) : "22:00");
      }, readOnly || !scheduleEnabled, "schedule-start"),
    }),
    h(LockSettingsRow, {
      key: "schedule-end",
      label: t("scheduleEnd"),
      control: timeInput(scheduleEnd, function (event) {
        commitFieldBusy("scheduleEnd", event && event.target ? String(event.target.value) : "07:00");
      }, readOnly || !scheduleEnabled, "schedule-end"),
    })
  );

  const remoteCard = h(LockSettingsCard, { key: "remote", title: t("remote") },
    h(LockSettingsRow, {
      key: "remote-allow",
      label: t("remoteLabel"),
      desc: t("remoteHint"),
      control: h(LockSettingsSwitch, {
        label: t("remoteLabel"),
        checked: settings.allowRemoteWhileLocked !== false,
        disabled: readOnly || busyField === "allowRemoteWhileLocked",
        onChange: function () {
          toggleField("allowRemoteWhileLocked", true);
        },
      }),
    })
  );

  const appearanceCard = h(LockSettingsCard, { key: "appearance", title: t("appearance"), desc: t("appearanceHint") },
    h(LockSettingsRow, {
      key: "blur",
      label: t("blur"),
      desc: t("blurHint"),
      control: h("div", { className: "dsh-lp-inline" },
        h("input", {
          className: "dsh-lp-range",
          type: "range",
          min: 0,
          max: 60,
          step: 1,
          value: blurShown,
          disabled: readOnly || busyField === "blurRadius",
          "aria-label": t("blur"),
          onChange: function (event) {
            setBlurDraft(Math.round(lockClamp(event && event.target ? event.target.value : 0, 0, 60)));
          },
          onPointerUp: commitBlur,
          onMouseUp: commitBlur,
          onTouchEnd: commitBlur,
          onKeyUp: commitBlur,
          onBlur: commitBlur,
        }),
        h("span", { className: "dsh-lp-value" }, String(blurShown) + "px")
      ),
    }),
    h(LockSettingsRow, {
      key: "hide",
      label: t("hideContent"),
      desc: t("hideContentHint"),
      control: h(LockSettingsSwitch, {
        label: t("hideContent"),
        checked: settings.hideContentWhileLocked === true,
        disabled: readOnly || busyField === "hideContentWhileLocked",
        onChange: function () {
          toggleField("hideContentWhileLocked", false);
        },
      }),
    })
  );

  return h("div", { className: "dsh-lp-root" },
    head,
    h("div", { className: "dsh-lp-body" },
      readOnly ? h("div", { className: "dsh-lp-notice dsh-lp-notice-err" }, t("readOnly")) : null,
      notice ? h("div", {
        className: "dsh-lp-notice " + (notice.type === "ok" ? "dsh-lp-notice-ok" : "dsh-lp-notice-err"),
        role: notice.type === "ok" ? "status" : "alert",
      }, t(notice.key, notice.params)) : null,
      generalCard,
      globalCard,
      targetsCard,
      autoCard,
      scheduleCard,
      remoteCard,
      appearanceCard,
      h("p", { className: "dsh-lp-footer" }, t("footer"))
    )
  );
}
