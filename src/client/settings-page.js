// dsh-lock settings page (source: src/client/settings-page.js)
// Rendered by index.js as the "lock" section of the DSH Settings page. The
// shell provides the scroll container, so this component only lays out rows.

const LOCK_SETTINGS_CSS = [
  ".dsh-lock-section{display:flex;flex-direction:column;width:100%;color:var(--dsw-alias-label-primary,inherit);",
  "  font-size:14px;line-height:22px}",
  ".dsh-lock-head{display:flex;flex-direction:column;gap:4px;padding:8px 0 4px}",
  ".dsh-lock-head-title{margin:0;font-size:16px;font-weight:500;line-height:24px}",
  ".dsh-lock-head-sub{margin:0;font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary,inherit)}",
  ".dsh-lock-group{display:flex;flex-direction:column}",
  ".dsh-lock-group-title{margin:12px 0 0;font-size:14px;font-weight:500;line-height:20px;",
  "  color:var(--dsw-alias-label-primary,inherit)}",
  ".dsh-lock-row{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:16px 0;",
  "  border-bottom:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2))}",
  ".dsh-lock-row-last{border-bottom:none}",
  ".dsh-lock-row-text{flex:1;min-width:0}",
  ".dsh-lock-row-label{font-size:14px;line-height:20px;color:var(--dsw-alias-label-primary,inherit)}",
  ".dsh-lock-row-desc{margin-top:4px;font-size:12px;line-height:18px;",
  "  color:var(--dsw-alias-label-secondary,inherit)}",
  ".dsh-lock-row-control{flex:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}",
  ".dsh-lock-block{display:flex;flex-direction:column;gap:12px;padding:16px 0;",
  "  border-bottom:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2))}",
  ".dsh-lock-block-last{border-bottom:none}",
  ".dsh-lock-block-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}",
  ".dsh-lock-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}",
  ".dsh-lock-inline{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
  ".dsh-lock-btn{height:32px;padding:0 12px;display:inline-flex;align-items:center;justify-content:center;gap:6px;",
  "  font-size:13px;line-height:20px;font-family:inherit;cursor:pointer;white-space:nowrap;",
  "  color:var(--dsw-alias-label-primary,inherit);background:transparent;",
  "  border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.32));",
  "  border-radius:var(--dsw-radius-md,12px)}",
  ".dsh-lock-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}",
  ".dsh-lock-btn:disabled{opacity:.4;cursor:default}",
  ".dsh-lock-btn-primary{border-color:transparent;color:#ffffff;",
  "  background:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lock-btn-primary:hover:not(:disabled){filter:brightness(1.08);",
  "  background:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lock-btn-danger{border-color:transparent;",
  "  color:var(--dsw-alias-state-error-primary,#e5484d)}",
  ".dsh-lock-input{height:32px;min-width:0;padding:0 10px;font-size:13px;line-height:20px;font-family:inherit;",
  "  color:var(--dsw-alias-label-primary,inherit);background:var(--dsw-alias-bg-layer-2,transparent);",
  "  border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.32));",
  "  border-radius:var(--dsw-radius-md,12px);outline:none}",
  ".dsh-lock-input:focus{border-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6);",
  "  box-shadow:0 0 0 2px rgba(65,118,230,.22)}",
  ".dsh-lock-input:disabled{opacity:.55}",
  ".dsh-lock-input-number{width:80px;text-align:center;padding:0 6px}",
  ".dsh-lock-input-time{width:124px}",
  ".dsh-lock-input-select{min-width:200px;max-width:100%;height:32px}",
  ".dsh-lock-range{width:160px;accent-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lock-range-val{min-width:44px;text-align:right;font-size:12px;line-height:18px;",
  "  color:var(--dsw-alias-label-secondary,inherit)}",
  ".dsh-lock-form{display:flex;flex-direction:column;gap:10px;max-width:360px;padding:12px;",
  "  border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.24));",
  "  border-radius:var(--dsw-radius-md,12px);background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.06))}",
  ".dsh-lock-form-title{margin:0;font-size:13px;line-height:20px}",
  ".dsh-lock-fields{display:flex;gap:8px;flex-wrap:wrap}",
  ".dsh-lock-fields .dsh-lock-input{flex:1 1 130px}",
  ".dsh-lock-msg{margin:0;font-size:12px;line-height:18px}",
  ".dsh-lock-msg-error{color:var(--dsw-alias-state-error-primary,#e5484d)}",
  ".dsh-lock-msg-success{color:var(--dsw-alias-state-success-primary,#1a7f37)}",
  ".dsh-lock-notice{margin:8px 0;padding:12px 14px;font-size:12px;line-height:18px;",
  "  color:var(--dsw-alias-label-secondary,inherit);",
  "  border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.24));",
  "  border-radius:var(--dsw-radius-md,12px);",
  "  background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.06))}",
  ".dsh-lock-table{width:100%;border-collapse:collapse;font-size:12px;line-height:18px}",
  ".dsh-lock-table th,.dsh-lock-table td{text-align:left;padding:8px;vertical-align:middle;",
  "  border-bottom:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.2))}",
  ".dsh-lock-table tr:last-child td{border-bottom:none}",
  ".dsh-lock-table th{font-weight:500;color:var(--dsw-alias-label-secondary,inherit)}",
  ".dsh-lock-table td{color:var(--dsw-alias-label-primary,inherit)}",
  ".dsh-lock-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;",
  "  color:var(--dsw-alias-label-secondary,inherit);overflow-wrap:anywhere}",
  ".dsh-lock-tag{display:inline-block;padding:0 6px;font-size:11px;line-height:16px;border-radius:var(--dsw-radius-sm,8px);",
  "  color:var(--dsw-alias-label-secondary,inherit);",
  "  border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28))}",
  ".dsh-lock-switch{position:relative;display:inline-flex;align-items:center;cursor:pointer;flex:none}",
  ".dsh-lock-switch input{position:absolute;width:1px;height:1px;margin:0;opacity:0;pointer-events:none}",
  ".dsh-lock-switch-track{position:relative;display:inline-block;width:36px;height:20px;border-radius:999px;",
  "  background:var(--dsw-alias-border-l2,rgba(127,127,127,.4));transition:background .15s ease}",
  ".dsh-lock-switch-track::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;",
  "  border-radius:50%;background:#ffffff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s ease}",
  ".dsh-lock-switch input:checked + .dsh-lock-switch-track{",
  "  background:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lock-switch input:checked + .dsh-lock-switch-track::after{transform:translateX(16px)}",
  ".dsh-lock-switch input:focus-visible + .dsh-lock-switch-track{",
  "  box-shadow:0 0 0 2px var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lock-switch input:disabled + .dsh-lock-switch-track{opacity:.4}",
  ".dsh-lock-footer{margin:8px 0;font-size:12px;line-height:18px;",
  "  color:var(--dsw-alias-label-secondary,inherit)}",
  "@media (prefers-reduced-motion:reduce){.dsh-lock-switch-track,.dsh-lock-switch-track::after{transition:none}}",
].join("\n");

function LockSwitch(props) {
  const options = props || {};
  return h(
    "label",
    { className: "dsh-lock-switch" },
    h("input", {
      type: "checkbox",
      checked: options.checked === true,
      disabled: options.disabled === true,
      "aria-label": options.label ? String(options.label) : undefined,
      onChange: function (event) {
        if (typeof options.onChange === "function") {
          try {
            options.onChange(!!(event && event.target && event.target.checked));
          } catch (error) {
            // never throw from a control handler
          }
        }
      },
    }),
    h("span", { className: "dsh-lock-switch-track", "aria-hidden": "true" }),
  );
}

function LockRow(props) {
  const options = props || {};
  return h(
    "div",
    { className: "dsh-lock-row" + (options.last ? " dsh-lock-row-last" : "") },
    h(
      "div",
      { className: "dsh-lock-row-text" },
      h("div", { className: "dsh-lock-row-label" }, options.label),
      options.desc ? h("div", { className: "dsh-lock-row-desc" }, options.desc) : null,
    ),
    h("div", { className: "dsh-lock-row-control" }, options.children),
  );
}

function LockMsg(props) {
  const message = props ? props.msg : null;
  if (!message || !message.text) return null;
  return h(
    "p",
    { className: "dsh-lock-msg " + (message.kind === "error" ? "dsh-lock-msg-error" : "dsh-lock-msg-success"), role: "status" },
    message.text,
  );
}

function lockValidatePassword(password, confirmation, minLength) {
  if (typeof password !== "string" || password.length < minLength) {
    return { ok: false, key: "passwordTooShort", params: { min: minLength } };
  }
  if (password !== confirmation) return { ok: false, key: "passwordMismatch", params: null };
  return { ok: true };
}

function lockSettingsWritable(engine, state) {
  if (state && typeof state === "object" && state.writable === false) return false;
  try {
    if (engine && engine.form && typeof engine.form.getSnapshot === "function") {
      const snapshot = engine.form.getSnapshot();
      if (snapshot && snapshot.writable === false) return false;
    }
  } catch (error) {
    // assume writable
  }
  return true;
}

function lockSettingsSelectable(engine) {
  const empty = { workspaces: [], sessions: [] };
  try {
    if (!engine || typeof engine.listSelectableTargets !== "function") return empty;
    const value = engine.listSelectableTargets();
    if (!value || typeof value !== "object" || typeof value.then === "function") return empty;
    return {
      workspaces: Array.isArray(value.workspaces) ? value.workspaces : [],
      sessions: Array.isArray(value.sessions) ? value.sessions : [],
    };
  } catch (error) {
    return empty;
  }
}

function lockSettingsActiveTarget(engine) {
  try {
    if (!engine || typeof engine.getActiveTarget !== "function") return null;
    const target = engine.getActiveTarget();
    if (!target || typeof target !== "object" || typeof target.then === "function") return null;
    if (target.kind !== "workspace" && target.kind !== "session") return null;
    if (target.id === undefined || target.id === null) return null;
    const id = String(target.id);
    return { kind: target.kind, id: id, label: target.label ? String(target.label) : id };
  } catch (error) {
    return null;
  }
}

function lockSettingsUseStateSync(engine) {
  const subscribe = React.useCallback(function (onChange) {
    let unsubscribe = null;
    try {
      if (engine && typeof engine.subscribe === "function") unsubscribe = engine.subscribe(onChange);
    } catch (error) {
      unsubscribe = null;
    }
    return function () {
      try {
        if (typeof unsubscribe === "function") unsubscribe();
      } catch (error) {
        // ignore
      }
    };
  }, [engine]);
  const getSnapshot = React.useCallback(function () {
    return lockStableState(engine);
  }, [engine]);
  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

function lockSettingsUseStateLegacy(engine) {
  const initial = React.useState(function () {
    return lockStableState(engine);
  });
  const state = initial[0];
  const setState = initial[1];
  React.useEffect(function () {
    let unsubscribe = null;
    try {
      if (engine && typeof engine.subscribe === "function") {
        unsubscribe = engine.subscribe(function () {
          setState(lockStableState(engine));
        });
      }
    } catch (error) {
      unsubscribe = null;
    }
    setState(lockStableState(engine));
    return function () {
      try {
        if (typeof unsubscribe === "function") unsubscribe();
      } catch (error) {
        // ignore
      }
    };
  }, [engine, setState]);
  return state;
}

const lockSettingsUseEngineState =
  typeof React.useSyncExternalStore === "function" ? lockSettingsUseStateSync : lockSettingsUseStateLegacy;

function LockSettingsSection(props) {
  const injected = props || {};
  const engine = injected.engine && typeof injected.engine === "object" ? injected.engine : null;
  const externalT = typeof injected.t === "function" ? injected.t : null;
  const t = function (key, params) {
    try {
      if (externalT) {
        const translated = externalT(key, params);
        if (translated !== undefined && translated !== null && translated !== key) return translated;
      }
    } catch (error) {
      // fall back to the bundled dictionary
    }
    return lockI18nT(key, params);
  };

  const state = lockSettingsUseEngineState(engine);
  const settings = lockReadSettings(state);
  const writable = lockSettingsWritable(engine, state);
  const ready = !!(state && typeof state === "object" && state.ready !== false);
  const disabled = !writable;

  const globalFormState = React.useState(false);
  const globalForm = globalFormState[0];
  const setGlobalForm = globalFormState[1];
  const globalPwState = React.useState("");
  const globalPw = globalPwState[0];
  const setGlobalPw = globalPwState[1];
  const globalPw2State = React.useState("");
  const globalPw2 = globalPw2State[0];
  const setGlobalPw2 = globalPw2State[1];
  const globalBusyState = React.useState(false);
  const globalBusy = globalBusyState[0];
  const setGlobalBusy = globalBusyState[1];
  const globalMsgState = React.useState(null);
  const globalMsg = globalMsgState[0];
  const setGlobalMsg = globalMsgState[1];

  const targetFormState = React.useState(null);
  const targetForm = targetFormState[0];
  const setTargetForm = targetFormState[1];
  const targetPwState = React.useState("");
  const targetPw = targetPwState[0];
  const setTargetPw = targetPwState[1];
  const targetPw2State = React.useState("");
  const targetPw2 = targetPw2State[0];
  const setTargetPw2 = targetPw2State[1];
  const targetBusyState = React.useState(false);
  const targetBusy = targetBusyState[0];
  const setTargetBusy = targetBusyState[1];
  const targetMsgState = React.useState(null);
  const targetMsg = targetMsgState[0];
  const setTargetMsg = targetMsgState[1];

  const blurDraftState = React.useState(null);
  const blurDraft = blurDraftState[0];
  const setBlurDraft = blurDraftState[1];
  const pickWorkspaceState = React.useState("");
  const pickWorkspace = pickWorkspaceState[0];
  const setPickWorkspace = pickWorkspaceState[1];
  const pickSessionState = React.useState("");
  const pickSession = pickSessionState[0];
  const setPickSession = pickSessionState[1];

  const enabled = lockBool(settings.enabled, true);
  const globalLock = lockBool(settings.globalLock, false);
  const globalHash = typeof settings.globalHash === "string" ? settings.globalHash : "";
  const hasGlobalPassword = globalHash.length > 0;
  const workspaceLock = lockBool(settings.workspaceLock, false);
  const sessionLock = lockBool(settings.sessionLock, false);
  const autoLockMinutes = Math.round(lockClamp(lockNum(settings.autoLockMinutes, 0), 0, 1440));
  const scheduleEnabled = lockBool(settings.scheduleEnabled, false);
  const scheduleStart = typeof settings.scheduleStart === "string" && settings.scheduleStart ? settings.scheduleStart : "22:00";
  const scheduleEnd = typeof settings.scheduleEnd === "string" && settings.scheduleEnd ? settings.scheduleEnd : "07:00";
  const allowRemote = lockBool(settings.allowRemoteWhileLocked, true);
  const blurRadius = Math.round(lockClamp(lockNum(settings.blurRadius, 18), 0, 40));
  const hideContent = lockBool(settings.hideContentWhileLocked, false);

  const targets = lockTargetList(state);
  const selectable = lockSettingsSelectable(engine);
  const activeTarget = lockSettingsActiveTarget(engine);
  const noPasswordsAtAll = !hasGlobalPassword && targets.length === 0;

  function flashGlobal(kind, key, params) {
    setGlobalMsg({ kind: kind, text: t(key, params) });
  }

  function flashTarget(kind, key, params) {
    setTargetMsg({ kind: kind, text: t(key, params) });
  }

  function saveField(field, value) {
    if (!writable) return;
    if (!engine || typeof engine.setField !== "function") {
      setGlobalMsg({ kind: "error", text: t("saveFailed") });
      return;
    }
    let result;
    try {
      result = engine.setField(field, value);
    } catch (error) {
      setGlobalMsg({ kind: "error", text: t("saveFailed") });
      return;
    }
    Promise.resolve(result).then(function (ok) {
      if (ok === false) setGlobalMsg({ kind: "error", text: t("saveFailed") });
    }, function () {
      setGlobalMsg({ kind: "error", text: t("saveFailed") });
    });
  }

  function openGlobalForm() {
    if (!writable) return;
    setGlobalPw("");
    setGlobalPw2("");
    setGlobalMsg(null);
    setGlobalForm(true);
  }

  function cancelGlobalForm() {
    setGlobalPw("");
    setGlobalPw2("");
    setGlobalForm(false);
  }

  function saveGlobalPassword() {
    if (!writable || globalBusy) return;
    if (!engine || typeof engine.setGlobalPassword !== "function") {
      flashGlobal("error", "saveFailed");
      return;
    }
    const validation = lockValidatePassword(globalPw, globalPw2, 4);
    if (!validation.ok) {
      flashGlobal("error", validation.key, validation.params);
      return;
    }
    setGlobalBusy(true);
    setGlobalMsg(null);
    const wasSet = hasGlobalPassword;
    let promise;
    try {
      promise = engine.setGlobalPassword(globalPw);
    } catch (error) {
      setGlobalBusy(false);
      flashGlobal("error", "saveFailed");
      return;
    }
    Promise.resolve(promise).then(function () {
      setGlobalBusy(false);
      setGlobalPw("");
      setGlobalPw2("");
      setGlobalForm(false);
      flashGlobal("success", wasSet ? "passwordChanged" : "passwordSet");
    }, function () {
      setGlobalBusy(false);
      flashGlobal("error", "saveFailed");
    });
  }

  function removeGlobalPassword() {
    if (!writable || globalBusy) return;
    if (!engine || typeof engine.setGlobalPassword !== "function") {
      flashGlobal("error", "saveFailed");
      return;
    }
    setGlobalBusy(true);
    setGlobalMsg(null);
    let promise;
    try {
      promise = engine.setGlobalPassword("");
    } catch (error) {
      setGlobalBusy(false);
      flashGlobal("error", "saveFailed");
      return;
    }
    Promise.resolve(promise).then(function () {
      setGlobalBusy(false);
      setGlobalForm(false);
      flashGlobal("success", "passwordRemoved");
    }, function () {
      setGlobalBusy(false);
      flashGlobal("error", "saveFailed");
    });
  }

  function lockNow() {
    if (!engine || typeof engine.lockNow !== "function") {
      flashGlobal("error", "saveFailed");
      return;
    }
    try {
      engine.lockNow("manual");
    } catch (error) {
      flashGlobal("error", "saveFailed");
    }
  }

  function openTargetForm(kind, id, label) {
    if (!writable) return;
    const cleanId = id === undefined || id === null ? "" : String(id);
    if (!cleanId) return;
    setTargetForm({ kind: kind, id: cleanId, label: label ? String(label) : cleanId });
    setTargetPw("");
    setTargetPw2("");
    setTargetMsg(null);
  }

  function cancelTargetForm() {
    setTargetForm(null);
    setTargetPw("");
    setTargetPw2("");
    setPickWorkspace("");
    setPickSession("");
  }

  function saveTargetPassword() {
    if (!writable || targetBusy || !targetForm) return;
    if (!engine || typeof engine.setTargetPassword !== "function") {
      flashTarget("error", "saveFailed");
      return;
    }
    const validation = lockValidatePassword(targetPw, targetPw2, 4);
    if (!validation.ok) {
      flashTarget("error", validation.key, validation.params);
      return;
    }
    setTargetBusy(true);
    setTargetMsg(null);
    let promise;
    try {
      promise = engine.setTargetPassword(targetForm.kind, targetForm.id, targetForm.label, targetPw);
    } catch (error) {
      setTargetBusy(false);
      flashTarget("error", "saveFailed");
      return;
    }
    Promise.resolve(promise).then(function () {
      setTargetBusy(false);
      setTargetForm(null);
      setTargetPw("");
      setTargetPw2("");
      setPickWorkspace("");
      setPickSession("");
      flashTarget("success", "targetAdded");
    }, function () {
      setTargetBusy(false);
      flashTarget("error", "saveFailed");
    });
  }

  function removeTarget(target) {
    if (!writable || !target) return;
    if (!engine || typeof engine.removeTarget !== "function") {
      flashTarget("error", "saveFailed");
      return;
    }
    let result;
    try {
      result = engine.removeTarget(target.kind, target.id);
    } catch (error) {
      flashTarget("error", "saveFailed");
      return;
    }
    Promise.resolve(result).then(function () {
      flashTarget("success", "targetRemoved");
    }, function () {
      flashTarget("error", "saveFailed");
    });
  }

  function changeAutoLock(event) {
    const raw = event && event.target ? event.target.value : "";
    saveField("autoLockMinutes", Math.round(lockClamp(lockNum(raw, 0), 0, 1440)));
  }

  function changeBlur(event) {
    const raw = event && event.target ? event.target.value : blurRadius;
    setBlurDraft(Math.round(lockClamp(lockNum(raw, blurRadius), 0, 40)));
  }

  function commitBlur() {
    if (blurDraft === null) return;
    const value = blurDraft;
    setBlurDraft(null);
    saveField("blurRadius", value);
  }

  if (!ready) {
    return h("div", { className: "dsh-lock-section" }, h("p", { className: "dsh-lock-notice" }, t("notReady")));
  }

  function renderGlobalGroup() {
    const rows = [];
    rows.push(
      h(LockRow, {
        key: "global-lock",
        label: t("globalLockLabel"),
        desc: t("globalHint"),
        children: h(LockSwitch, {
          checked: globalLock,
          disabled: disabled || !hasGlobalPassword,
          label: t("globalLockLabel"),
          onChange: function (checked) {
            saveField("globalLock", checked);
          },
        }),
      }),
    );
    rows.push(h(LockMsg, { key: "global-msg", msg: globalMsg }));
    if (!hasGlobalPassword) {
      rows.push(
        h(
          "div",
          { className: "dsh-lock-block", key: "global-set" },
          h("p", { className: "dsh-lock-row-desc" }, t("globalNotConfigured")),
          h(
                "div",
                { className: "dsh-lock-form" },
                h("p", { className: "dsh-lock-form-title" }, t("globalSet")),
                h(
                  "div",
                  { className: "dsh-lock-fields" },
                  h("input", {
                    className: "dsh-lock-input",
                    type: "password",
                    autoComplete: "new-password",
                    placeholder: t("password"),
                    "aria-label": t("password"),
                    value: globalPw,
                    disabled: disabled || globalBusy,
                    onChange: function (event) {
                      setGlobalPw(event && event.target ? String(event.target.value) : "");
                    },
                  }),
                  h("input", {
                    className: "dsh-lock-input",
                    type: "password",
                    autoComplete: "new-password",
                    placeholder: t("confirm"),
                    "aria-label": t("confirm"),
                    value: globalPw2,
                    disabled: disabled || globalBusy,
                    onChange: function (event) {
                      setGlobalPw2(event && event.target ? String(event.target.value) : "");
                    },
                  }),
                ),
                h(
                  "div",
                  { className: "dsh-lock-actions" },
                  h(
                    "button",
                    {
                      className: "dsh-lock-btn dsh-lock-btn-primary",
                      type: "button",
                      disabled: disabled || globalBusy,
                      onClick: saveGlobalPassword,
                    },
                    globalBusy ? t("verifying") : t("globalSet"),
                  ),
                ),
          ),
        ),
      );
    } else {
      rows.push(
        h(
          "div",
          { className: "dsh-lock-block", key: "global-manage" },
          globalForm
            ? h(
                "div",
                { className: "dsh-lock-form" },
                h("p", { className: "dsh-lock-form-title" }, t("globalChange")),
                h(
                  "div",
                  { className: "dsh-lock-fields" },
                  h("input", {
                    className: "dsh-lock-input",
                    type: "password",
                    autoComplete: "new-password",
                    placeholder: t("password"),
                    "aria-label": t("password"),
                    value: globalPw,
                    disabled: disabled || globalBusy,
                    onChange: function (event) {
                      setGlobalPw(event && event.target ? String(event.target.value) : "");
                    },
                  }),
                  h("input", {
                    className: "dsh-lock-input",
                    type: "password",
                    autoComplete: "new-password",
                    placeholder: t("confirm"),
                    "aria-label": t("confirm"),
                    value: globalPw2,
                    disabled: disabled || globalBusy,
                    onChange: function (event) {
                      setGlobalPw2(event && event.target ? String(event.target.value) : "");
                    },
                  }),
                ),
                h(
                  "div",
                  { className: "dsh-lock-actions" },
                  h(
                    "button",
                    {
                      className: "dsh-lock-btn dsh-lock-btn-primary",
                      type: "button",
                      disabled: disabled || globalBusy,
                      onClick: saveGlobalPassword,
                    },
                    globalBusy ? t("verifying") : t("save"),
                  ),
                  h(
                    "button",
                    {
                      className: "dsh-lock-btn",
                      type: "button",
                      disabled: globalBusy,
                      onClick: cancelGlobalForm,
                    },
                    t("cancel"),
                  ),
                ),
                h(LockMsg, { msg: globalMsg && globalMsg.kind === "error" ? globalMsg : null }),
              )
            : h(
                "div",
                { className: "dsh-lock-actions" },
                h(
                  "button",
                  { className: "dsh-lock-btn", type: "button", disabled: disabled, onClick: openGlobalForm },
                  t("globalChange"),
                ),
                h(
                  "button",
                  { className: "dsh-lock-btn dsh-lock-btn-danger", type: "button", disabled: disabled || globalBusy, onClick: removeGlobalPassword },
                  t("globalRemove"),
                ),
                h(
                  "button",
                  { className: "dsh-lock-btn", type: "button", disabled: disabled || noPasswordsAtAll, onClick: lockNow },
                  t("lockNow"),
                ),
                h(LockMsg, { msg: globalMsg ? globalMsg : null }),
              ),
        ),
      );
    }
    return h(
      "section",
      { className: "dsh-lock-group", "aria-label": t("globalTitle") },
      h("h3", { className: "dsh-lock-group-title" }, t("globalTitle")),
      rows,
    );
  }

  function renderTargetsGroup() {
    const children = [];
    children.push(
      h(LockRow, {
        key: "targets-workspace",
        label: t("targetsWorkspace"),
        desc: t("workspaceLabel"),
        children: h(LockSwitch, {
          checked: workspaceLock,
          disabled: disabled,
          label: t("targetsWorkspace"),
          onChange: function (checked) {
            saveField("workspaceLock", checked);
          },
        }),
      }),
      h(LockRow, {
        key: "targets-session",
        label: t("targetsSession"),
        desc: t("sessionLabel"),
        children: h(LockSwitch, {
          checked: sessionLock,
          disabled: disabled,
          label: t("targetsSession"),
          onChange: function (checked) {
            saveField("sessionLock", checked);
          },
        }),
      }),
    );

    children.push(
      h(
        "div",
        { className: "dsh-lock-block", key: "targets-current" },
        activeTarget
          ? h(
              "p",
              { className: "dsh-lock-row-desc" },
              t("currentTarget", { label: activeTarget.label }),
            )
          : h("p", { className: "dsh-lock-row-desc" }, t("noActiveTarget")),
        h(
          "div",
          { className: "dsh-lock-actions" },
          h(
            "button",
            {
              className: "dsh-lock-btn",
              type: "button",
              disabled: disabled || !activeTarget || activeTarget.kind !== "workspace",
              onClick: function () {
                if (activeTarget && activeTarget.kind === "workspace") openTargetForm("workspace", activeTarget.id, activeTarget.label);
              },
            },
            t("setForCurrentWorkspace"),
          ),
          h(
            "button",
            {
              className: "dsh-lock-btn",
              type: "button",
              disabled: disabled || !activeTarget || activeTarget.kind !== "session",
              onClick: function () {
                if (activeTarget && activeTarget.kind === "session") openTargetForm("session", activeTarget.id, activeTarget.label);
              },
            },
            t("setForCurrentSession"),
          ),
        ),
      ),
    );

    const pickers = [];
    if (selectable.workspaces.length > 0) {
      pickers.push(
        h(
          "div",
          { className: "dsh-lock-inline", key: "picker-workspace" },
          h("span", { className: "dsh-lock-tag" }, t("workspaceLabel")),
          h(
            "select",
            {
              className: "dsh-lock-input dsh-lock-input-select",
              value: pickWorkspace,
              disabled: disabled,
              "aria-label": t("selectWorkspace"),
              onChange: function (event) {
                const id = event && event.target ? String(event.target.value) : "";
                setPickWorkspace(id);
                if (!id) return;
                for (let i = 0; i < selectable.workspaces.length; i += 1) {
                  const item = selectable.workspaces[i];
                  if (item && String(item.id) === id) {
                    openTargetForm("workspace", item.id, item.label ? String(item.label) : id);
                    return;
                  }
                }
              },
            },
            h("option", { value: "" }, t("selectWorkspace")),
            selectable.workspaces.map(function (item) {
              if (!item || item.id === undefined || item.id === null) return null;
              const id = String(item.id);
              const label = item.label ? String(item.label) : id;
              return h(
                "option",
                { key: "ws:" + id, value: id },
                label + (item.locked ? " (" + t("targetHasPassword") + ")" : ""),
              );
            }),
          ),
        ),
      );
    }
    if (selectable.sessions.length > 0) {
      pickers.push(
        h(
          "div",
          { className: "dsh-lock-inline", key: "picker-session" },
          h("span", { className: "dsh-lock-tag" }, t("sessionLabel")),
          h(
            "select",
            {
              className: "dsh-lock-input dsh-lock-input-select",
              value: pickSession,
              disabled: disabled,
              "aria-label": t("selectSession"),
              onChange: function (event) {
                const id = event && event.target ? String(event.target.value) : "";
                setPickSession(id);
                if (!id) return;
                for (let i = 0; i < selectable.sessions.length; i += 1) {
                  const item = selectable.sessions[i];
                  if (item && String(item.id) === id) {
                    openTargetForm("session", item.id, item.label ? String(item.label) : id);
                    return;
                  }
                }
              },
            },
            h("option", { value: "" }, t("selectSession")),
            selectable.sessions.map(function (item) {
              if (!item || item.id === undefined || item.id === null) return null;
              const id = String(item.id);
              const label = item.label ? String(item.label) : id;
              return h(
                "option",
                { key: "ss:" + id, value: id },
                label + (item.locked ? " (" + t("targetHasPassword") + ")" : ""),
              );
            }),
          ),
        ),
      );
    }
    if (pickers.length > 0) {
      children.push(
        h(
          "div",
          { className: "dsh-lock-block", key: "targets-pickers" },
          h("div", { className: "dsh-lock-block-head" }, h("div", { className: "dsh-lock-row-label" }, t("setTargetPassword"))),
          pickers,
        ),
      );
    }

    const tableRows = targets.map(function (target) {
      return h(
        "tr",
        { key: target.key },
        h("td", null, target.label),
        h(
          "td",
          null,
          target.kind === "workspace" ? t("workspaceLabel") : t("sessionLabel"),
        ),
        h("td", { className: "dsh-lock-mono" }, target.id),
        h(
          "td",
          { style: { textAlign: "right" } },
          h(
            "button",
            {
              className: "dsh-lock-btn dsh-lock-btn-danger",
              type: "button",
              disabled: disabled,
              onClick: function () {
                removeTarget(target);
              },
            },
            t("remove"),
          ),
        ),
      );
    });

    children.push(
      h(
        "div",
        { className: "dsh-lock-block", key: "targets-table" },
        h("div", { className: "dsh-lock-block-head" }, h("div", { className: "dsh-lock-row-label" }, t("targetsConfigured"))),
        targets.length === 0
          ? h("p", { className: "dsh-lock-row-desc" }, t("targetsEmpty"))
          : h(
              "table",
              { className: "dsh-lock-table" },
              h(
                "thead",
                null,
                h(
                  "tr",
                  null,
                  h("th", null, t("targetLabel")),
                  h("th", null, t("targetKind")),
                  h("th", null, t("targetId")),
                  h("th", { style: { textAlign: "right" } }, ""),
                ),
              ),
              h("tbody", null, tableRows),
            ),
      ),
    );

    if (targetForm) {
      children.push(
        h(
          "div",
          { className: "dsh-lock-block", key: "targets-form" },
          h(
            "div",
            { className: "dsh-lock-form" },
            h("p", { className: "dsh-lock-form-title" }, t("targetFormTitle", { label: targetForm.label })),
            h(
              "div",
              { className: "dsh-lock-fields" },
              h("input", {
                className: "dsh-lock-input",
                type: "password",
                autoComplete: "new-password",
                placeholder: t("password"),
                "aria-label": t("password"),
                value: targetPw,
                disabled: disabled || targetBusy,
                onChange: function (event) {
                  setTargetPw(event && event.target ? String(event.target.value) : "");
                },
              }),
              h("input", {
                className: "dsh-lock-input",
                type: "password",
                autoComplete: "new-password",
                placeholder: t("confirm"),
                "aria-label": t("confirm"),
                value: targetPw2,
                disabled: disabled || targetBusy,
                onChange: function (event) {
                  setTargetPw2(event && event.target ? String(event.target.value) : "");
                },
              }),
            ),
            h(
              "div",
              { className: "dsh-lock-actions" },
              h(
                "button",
                {
                  className: "dsh-lock-btn dsh-lock-btn-primary",
                  type: "button",
                  disabled: disabled || targetBusy,
                  onClick: saveTargetPassword,
                },
                targetBusy ? t("verifying") : t("save"),
              ),
              h(
                "button",
                { className: "dsh-lock-btn", type: "button", disabled: targetBusy, onClick: cancelTargetForm },
                t("cancel"),
              ),
            ),
            h(LockMsg, { msg: targetMsg }),
          ),
        ),
      );
    } else if (targetMsg) {
      children.push(h("div", { className: "dsh-lock-block", key: "targets-msg" }, h(LockMsg, { msg: targetMsg })));
    }

    return h(
      "section",
      { className: "dsh-lock-group", "aria-label": t("targetsTitle") },
      h("h3", { className: "dsh-lock-group-title" }, t("targetsTitle")),
      children,
    );
  }

  return h(
    "div",
    { className: "dsh-lock-section" },
    h(
      "div",
      { className: "dsh-lock-head" },
      h("h2", { className: "dsh-lock-head-title" }, t("title")),
      h("p", { className: "dsh-lock-head-sub" }, t("subtitle")),
    ),
    writable ? null : h("p", { className: "dsh-lock-notice" }, t("readOnly")),
    h(
      "section",
      { className: "dsh-lock-group", "aria-label": t("groupGeneral") },
      h("h3", { className: "dsh-lock-group-title" }, t("groupGeneral")),
      h(LockRow, {
        label: t("enabled"),
        desc: t("enabledHint"),
        last: true,
        children: h(LockSwitch, {
          checked: enabled,
          disabled: disabled,
          label: t("enabled"),
          onChange: function (checked) {
            saveField("enabled", checked);
          },
        }),
      }),
    ),
    renderGlobalGroup(),
    renderTargetsGroup(),
    h(
      "section",
      { className: "dsh-lock-group", "aria-label": t("autoLock") },
      h("h3", { className: "dsh-lock-group-title" }, t("autoLock")),
      h(LockRow, {
        label: t("autoLockLabel"),
        desc: t("autoLockHint"),
        children: [
          h("input", {
            key: "auto-minutes",
            className: "dsh-lock-input dsh-lock-input-number",
            type: "number",
            min: 0,
            max: 1440,
            step: 1,
            value: autoLockMinutes,
            disabled: disabled,
            "aria-label": t("autoLockLabel"),
            onChange: changeAutoLock,
          }),
          h("span", { key: "auto-minutes-unit", className: "dsh-lock-row-desc" }, t("minutes")),
        ],
      }),
      h(LockRow, {
        label: t("schedule"),
        desc: t("scheduleHint"),
        children: h(LockSwitch, {
          checked: scheduleEnabled,
          disabled: disabled,
          label: t("schedule"),
          onChange: function (checked) {
            saveField("scheduleEnabled", checked);
          },
        }),
      }),
      h(LockRow, {
        label: t("scheduleStart"),
        children: h("input", {
          className: "dsh-lock-input dsh-lock-input-time",
          type: "time",
          value: scheduleStart,
          disabled: disabled || !scheduleEnabled,
          "aria-label": t("scheduleStart"),
          onChange: function (event) {
            saveField("scheduleStart", event && event.target ? String(event.target.value) : scheduleStart);
          },
        }),
      }),
      h(LockRow, {
        label: t("scheduleEnd"),
        last: true,
        children: h("input", {
          className: "dsh-lock-input dsh-lock-input-time",
          type: "time",
          value: scheduleEnd,
          disabled: disabled || !scheduleEnabled,
          "aria-label": t("scheduleEnd"),
          onChange: function (event) {
            saveField("scheduleEnd", event && event.target ? String(event.target.value) : scheduleEnd);
          },
        }),
      }),
    ),
    h(
      "section",
      { className: "dsh-lock-group", "aria-label": t("remote") },
      h("h3", { className: "dsh-lock-group-title" }, t("remote")),
      h(LockRow, {
        label: t("remoteLabel"),
        desc: t("remoteHint"),
        last: true,
        children: h(LockSwitch, {
          checked: allowRemote,
          disabled: disabled,
          label: t("remoteLabel"),
          onChange: function (checked) {
            saveField("allowRemoteWhileLocked", checked);
          },
        }),
      }),
    ),
    h(
      "section",
      { className: "dsh-lock-group", "aria-label": t("appearance") },
      h("h3", { className: "dsh-lock-group-title" }, t("appearance")),
      h(LockRow, {
        label: t("blur"),
        desc: t("blurHint"),
        children: [
          h("input", {
            key: "blur-range",
            className: "dsh-lock-range",
            type: "range",
            min: 0,
            max: 40,
            step: 1,
            value: blurDraft === null ? blurRadius : blurDraft,
            disabled: disabled,
            "aria-label": t("blur"),
            onChange: changeBlur,
            onPointerUp: commitBlur,
            onMouseUp: commitBlur,
            onTouchEnd: commitBlur,
            onKeyUp: commitBlur,
            onBlur: commitBlur,
          }),
          h("span", { key: "blur-value", className: "dsh-lock-range-val" }, String(blurDraft === null ? blurRadius : blurDraft) + " px"),
        ],
      }),
      h(LockRow, {
        label: t("hideContent"),
        desc: t("hideContentHint"),
        last: true,
        children: h(LockSwitch, {
          checked: hideContent,
          disabled: disabled,
          label: t("hideContent"),
          onChange: function (checked) {
            saveField("hideContentWhileLocked", checked);
          },
        }),
      }),
    ),
    h("p", { className: "dsh-lock-footer" }, t("footer")),
  );
}
