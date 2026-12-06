// dsh-lock lock overlay (source: src/client/lock-overlay.js)
// A fixed, full-screen React overlay rendered into a body child. The overlay is
// mounted once by index.js and renders null while the app is unlocked.

const LOCK_OVERLAY_CSS = [
  // The root is a permanently mounted portal. It must be transparent to input
  // while unlocked, otherwise an empty full-screen layer swallows every click.
  "#dsh-lock-overlay-root{position:fixed;inset:0;z-index:" + String(LOCK_Z_INDEX) + ";pointer-events:none;display:block;",
  "  font-family:inherit;color:var(--dsw-alias-label-primary,inherit);-webkit-font-smoothing:antialiased}",
  "#dsh-lock-overlay-root *{box-sizing:border-box}",
  ".dsh-lock-overlay{position:absolute;inset:0;pointer-events:auto}",
  ".dsh-lock-dim{position:absolute;inset:0;background:var(--dsw-alias-bg-mask-1,rgba(0,0,0,.3));}",
  ".dsh-lock-dim.dsh-lock-dim-opaque{background:var(--dsw-alias-bg-layer-2,#1b1b1e);}",
  ".dsh-lock-stage{position:relative;display:flex;align-items:center;justify-content:center;",
  "  width:100%;height:100%;padding:24px;overflow:auto}",
  ".dsh-lock-card{width:100%;max-width:380px;padding:28px 24px 24px;text-align:center;",
  "  background:var(--dsw-alias-bg-layer-2,#202024);",
  "  border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));",
  "  border-radius:var(--dsw-radius-panel,16px);",
  "  box-shadow:var(--dsw-elevation-prominent,0 12px 32px rgba(0,0,0,.32));}",
  ".dsh-lock-icon{width:44px;height:44px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;",
  "  border-radius:50%;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));",
  "  color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lock-icon svg{display:block}",
  ".dsh-lock-title{margin:0;font-size:18px;line-height:26px;font-weight:600;letter-spacing:-.01em}",
  ".dsh-lock-reason{margin:8px 0 0;font-size:13px;line-height:20px;",
  "  color:var(--dsw-alias-label-secondary,inherit);overflow-wrap:anywhere}",
  ".dsh-lock-target{margin:4px 0 0;font-size:12px;line-height:18px;",
  "  color:var(--dsw-alias-label-secondary,inherit);overflow-wrap:anywhere}",
  ".dsh-lock-hint{margin:10px 0 0;padding:8px 10px;border-radius:var(--dsw-radius-md,10px);",
  "  background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.08));font-size:12px;line-height:18px;",
  "  text-align:left;color:var(--dsw-alias-label-secondary,inherit)}",
  ".dsh-lock-overlay-partial{border-radius:0}",
  ".dsh-lock-form{margin:20px 0 0;display:flex;flex-direction:column;gap:10px}",
  ".dsh-lock-input{width:100%;height:40px;padding:0 12px;font-size:14px;line-height:22px;",
  "  color:var(--dsw-alias-label-primary,inherit);background:transparent;",
  "  border:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.42));",
  "  border-radius:var(--dsw-radius-md,12px);outline:none;font-family:inherit}",
  ".dsh-lock-input:focus{border-color:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6);",
  "  box-shadow:0 0 0 3px rgba(65,118,230,.22)}",
  ".dsh-lock-input:disabled{opacity:.6}",
  ".dsh-lock-error{margin:0;font-size:12px;line-height:18px;text-align:left;",
  "  color:var(--dsw-alias-state-error-primary,#e5484d)}",
  ".dsh-lock-attempts{margin:0;font-size:12px;line-height:18px;text-align:left;",
  "  color:var(--dsw-alias-label-secondary,inherit)}",
  ".dsh-lock-submit{height:40px;border:0;border-radius:var(--dsw-radius-md,12px);cursor:pointer;",
  "  font-size:14px;line-height:22px;font-weight:500;font-family:inherit;",
  "  color:#ffffff;background:var(--dsw-alias-brand-primary-new-colorprimary-new-color,#4176e6)}",
  ".dsh-lock-submit:hover:not(:disabled){filter:brightness(1.08)}",
  ".dsh-lock-submit:disabled{opacity:.5;cursor:default;filter:none}",
  ".dsh-lock-remote{margin:14px 0 0;padding-top:12px;font-size:12px;line-height:18px;text-align:left;",
  "  color:var(--dsw-alias-label-secondary,inherit);",
  "  border-top:.5px solid var(--dsw-alias-border-l2,rgba(127,127,127,.24))}",
  ".dsh-lock-shake{animation:dsh-lock-shake .32s ease-in-out}",
  "@keyframes dsh-lock-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}",
  "  40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}",
  "@media (prefers-reduced-motion:reduce){.dsh-lock-shake{animation:none}}",
  "html.dsh-lock-locked #root,body.dsh-lock-locked #root,html.dsh-lock-locked #app,body.dsh-lock-locked #app{",
  "  filter:blur(var(--dsh-lock-blur,18px));pointer-events:none;user-select:none}",
  "body.dsh-lock-locked.dsh-lock-hide #root,body.dsh-lock-locked.dsh-lock-hide #app{filter:none}",
  "body.dsh-lock-locked{overflow:hidden}",
].join("\n");

function lockOverlayUseStateSync(engine) {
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

function lockOverlayUseStateLegacy(engine) {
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

const lockOverlayUseEngineState =
  typeof React.useSyncExternalStore === "function" ? lockOverlayUseStateSync : lockOverlayUseStateLegacy;

// Sidebar anchors are stable aria-labels (hashed class names change between
// releases). The target-scoped lock must leave this whole left column usable.
const LOCK_SIDEBAR_ANCHORS = ["会话", "全局面板", "账号菜单", "新建会话", "搜索会话", "添加工作区", "视图选项"];

/**
 * Right edge (CSS px) of the app sidebar. 0 when the sidebar cannot be found,
 * in which case the caller falls back to covering the full window.
 */
function lockMeasureSidebarRight() {
  try {
    if (typeof document === "undefined") return 0;
    const viewportHeight = window.innerHeight || 0;
    let right = 0;
    for (let index = 0; index < LOCK_SIDEBAR_ANCHORS.length; index += 1) {
      const anchor = document.querySelector('[aria-label="' + LOCK_SIDEBAR_ANCHORS[index] + '"]');
      if (!anchor) continue;
      const rect = anchor.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) right = Math.max(right, rect.right);
    }
    // The account menu sits at the bottom of the sidebar: its tallest narrow
    // left-aligned ancestor is the sidebar container itself.
    const account = document.querySelector('[aria-label="账号菜单"]');
    let node = account ? account.parentElement : null;
    while (node && node !== document.body && node !== document.documentElement) {
      const rect = node.getBoundingClientRect();
      if (rect.height >= viewportHeight * 0.5 && rect.width > 0 && rect.width <= 460 && rect.left <= 80) {
        right = Math.max(right, rect.right);
        break;
      }
      node = node.parentElement;
    }
    return right > 0 ? Math.round(right) : 0;
  } catch (error) {
    return 0;
  }
}

/** True when a keyboard event belongs to the sidebar, which stays interactive. */
function lockOverlayKeydownInSidebar(event) {
  try {
    if (typeof document === "undefined") return false;
    const path = event && typeof event.composedPath === "function" ? event.composedPath() : [];
    for (let index = 0; index < path.length; index += 1) {
      const node = path[index];
      if (!node || typeof node.getAttribute !== "function") continue;
      const label = node.getAttribute("aria-label");
      if (label && LOCK_SIDEBAR_ANCHORS.indexOf(label) !== -1) return true;
    }
    const right = lockMeasureSidebarRight();
    const active = document.activeElement;
    if (right > 0 && active && typeof active.getBoundingClientRect === "function") {
      const rect = active.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.left >= 0 && rect.right <= right + 2) return true;
    }
    return false;
  } catch (error) {
    return false;
  }
}

function lockOverlayEventHits(event, root) {
  if (!root) return false;
  try {
    if (event && typeof event.composedPath === "function") {
      const path = event.composedPath();
      for (let i = 0; i < path.length; i += 1) if (path[i] === root) return true;
    }
  } catch (error) {
    // fall back to the target check
  }
  const target = event ? event.target : null;
  try {
    return !!(target && (target === root || (typeof root.contains === "function" && root.contains(target))));
  } catch (error) {
    return false;
  }
}

function LockOverlayView(props) {
  const engine = props && props.engine ? props.engine : null;
  const state = lockOverlayUseEngineState(engine);
  const settings = lockReadSettings(state);
  const blurRadius = lockClamp(lockNum(settings.blurRadius, 18), 0, 60);
  const hideContent = lockBool(settings.hideContentWhileLocked, false);
  const locked = !!(state && state.locked === true && state.remoteBypass !== true);
  const scope = state ? state.scope : null;
  // Global locks cover the whole window; workspace/session locks only cover the
  // content column so the sidebar keeps letting the user switch away.
  const partial = !!(locked && scope === "target");
  const reason = state ? state.reason : null;
  const targetId = state ? state.targetId : null;

  const passwordState = React.useState("");
  const password = passwordState[0];
  const setPassword = passwordState[1];
  const busyState = React.useState(false);
  const busy = busyState[0];
  const setBusy = busyState[1];
  const errorState = React.useState("");
  const errorKey = errorState[0];
  const setErrorKey = errorState[1];
  const failureState = React.useState(0);
  const failures = failureState[0];
  const setFailures = failureState[1];
  const cooldownState = React.useState(0);
  const cooldownUntil = cooldownState[0];
  const setCooldownUntil = cooldownState[1];
  const tickState = React.useReducer(function (count) { return count + 1; }, 0);
  const forceTick = tickState[1];

  const inputRef = React.useRef(null);
  const passwordRef = React.useRef("");
  const busyRef = React.useRef(false);
  const failuresRef = React.useRef(0);

  const cooling = Date.now() < cooldownUntil;

  function focusInput() {
    try {
      if (inputRef.current && typeof inputRef.current.focus === "function") inputRef.current.focus();
    } catch (error) {
      // ignore
    }
  }

  function resetAttempts() {
    failuresRef.current = 0;
    setFailures(0);
    setCooldownUntil(0);
  }

  function submitNow() {
    try {
      if (!locked || busyRef.current) return;
      if (Date.now() < cooldownUntil) return;
      const candidate = passwordRef.current;
      if (!candidate) {
        focusInput();
        return;
      }
      if (!engine || typeof engine.tryUnlock !== "function") {
        setErrorKey("wrongPassword");
        return;
      }
      busyRef.current = true;
      setBusy(true);
      setErrorKey("");
      let promise;
      try {
        promise = engine.tryUnlock(candidate);
      } catch (error) {
        busyRef.current = false;
        setBusy(false);
        setErrorKey("wrongPassword");
        return;
      }
      Promise.resolve(promise).then(function (result) {
        busyRef.current = false;
        setBusy(false);
        if (result && result.ok === true) {
          passwordRef.current = "";
          setPassword("");
          setErrorKey("");
          resetAttempts();
          return;
        }
        const code = result ? result.error : "";
        passwordRef.current = "";
        setPassword("");
        if (code === "no-password") {
          setErrorKey("lockedNoPassword");
          return;
        }
        const nextFailures = failuresRef.current + 1;
        failuresRef.current = nextFailures;
        setFailures(nextFailures);
        if (nextFailures >= 3) {
          failuresRef.current = 0;
          setFailures(3);
          setCooldownUntil(Date.now() + 1500);
          setErrorKey("cooldown");
        } else {
          setErrorKey("wrongPassword");
        }
        focusInput();
      }, function () {
        busyRef.current = false;
        setBusy(false);
        setErrorKey("wrongPassword");
      });
    } catch (error) {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function handleSubmit(event) {
    if (event && typeof event.preventDefault === "function") event.preventDefault();
    submitNow();
  }

  function handlePasswordChange(event) {
    const value = event && event.target ? String(event.target.value) : "";
    passwordRef.current = value;
    setPassword(value);
  }

  React.useEffect(function () {
    if (!locked) {
      passwordRef.current = "";
      setPassword("");
      setErrorKey("");
      resetAttempts();
      return;
    }
    const timer = setTimeout(focusInput, 30);
    return function () {
      clearTimeout(timer);
    };
  }, [locked]);

  React.useEffect(function () {
    if (!cooling) return undefined;
    const remaining = Math.max(0, cooldownUntil - Date.now());
    const timer = setTimeout(forceTick, remaining + 20);
    return function () {
      clearTimeout(timer);
    };
  }, [cooling, cooldownUntil, forceTick]);

  React.useEffect(function () {
    try {
      const html = document.documentElement;
      const body = document.body;
      // A target-scoped lock only covers the content column: the sidebar keeps
      // its blur-free, interactive state.
      if (!locked || partial) {
        if (html) {
          html.classList.remove("dsh-lock-locked");
          html.classList.remove("dsh-lock-hide");
          html.style.removeProperty("--dsh-lock-blur");
        }
        if (body) {
          body.classList.remove("dsh-lock-locked");
          body.classList.remove("dsh-lock-hide");
        }
        return undefined;
      }
      if (html) {
        html.classList.add("dsh-lock-locked");
        html.style.setProperty("--dsh-lock-blur", blurRadius + "px");
        if (hideContent) html.classList.add("dsh-lock-hide");
      }
      if (body) {
        body.classList.add("dsh-lock-locked");
        if (hideContent) body.classList.add("dsh-lock-hide");
      }
      return function () {
        try {
          if (html) {
            html.classList.remove("dsh-lock-locked");
            html.classList.remove("dsh-lock-hide");
            html.style.removeProperty("--dsh-lock-blur");
          }
          if (body) {
            body.classList.remove("dsh-lock-locked");
            body.classList.remove("dsh-lock-hide");
          }
        } catch (error) {
          // ignore
        }
      };
    } catch (error) {
      return undefined;
    }
  }, [locked, partial, blurRadius, hideContent]);

  // Target-scoped lock: confine the portal to the content column and track
  // sidebar resizes (window resize, collapsed sidebar, layout changes).
  React.useEffect(function () {
    const element = typeof document !== "undefined" ? document.getElementById("dsh-lock-overlay-root") : null;
    if (!element) return undefined;
    function clearBox() {
      try {
        element.style.left = "";
        element.style.top = "";
        element.style.right = "";
        element.style.bottom = "";
        element.style.width = "";
        element.style.height = "";
      } catch (error) {
        /* ignore */
      }
    }
    if (!locked || !partial) {
      clearBox();
      return undefined;
    }
    function applyBox() {
      try {
        const width = window.innerWidth || 0;
        const height = window.innerHeight || 0;
        const sidebarRight = lockMeasureSidebarRight();
        const contentLeft = sidebarRight > 0 && width - sidebarRight >= 240 ? sidebarRight : 0;
        element.style.left = contentLeft + "px";
        element.style.top = "0px";
        element.style.right = "auto";
        element.style.bottom = "auto";
        element.style.width = Math.max(0, width - contentLeft) + "px";
        element.style.height = height + "px";
      } catch (error) {
        /* ignore */
      }
    }
    applyBox();
    const timer = window.setInterval(applyBox, 400);
    window.addEventListener("resize", applyBox);
    return function () {
      window.clearInterval(timer);
      window.removeEventListener("resize", applyBox);
      clearBox();
    };
  }, [locked, partial]);

  React.useEffect(function () {
    if (!locked) return undefined;
    function onKeyDown(event) {
      try {
        const root = document.getElementById("dsh-lock-overlay-root");
        if (lockOverlayEventHits(event, root)) return;
        if (partial && lockOverlayKeydownInSidebar(event)) return;
        if (event && typeof event.stopPropagation === "function") event.stopPropagation();
        if (event && (event.key === "Enter" || event.key === " " || event.key === "Spacebar")) {
          if (typeof event.preventDefault === "function") event.preventDefault();
        }
      } catch (error) {
        // never let a key handler throw
      }
    }
    try {
      window.addEventListener("keydown", onKeyDown, true);
    } catch (error) {
      return undefined;
    }
    return function () {
      try {
        window.removeEventListener("keydown", onKeyDown, true);
      } catch (error) {
        // ignore
      }
    };
  }, [locked, partial]);

  // Keep the permanently mounted portal out of the page while unlocked.
  React.useEffect(function () {
    try {
      const element = document.getElementById("dsh-lock-overlay-root");
      if (!element) return;
      element.style.display = locked ? "block" : "none";
      element.setAttribute("aria-hidden", locked ? "false" : "true");
    } catch (error) {
      // never let a DOM tweak break rendering
    }
  }, [locked]);

  if (!locked) return null;

  const targets = lockTargetList(state);
  const target = lockFindTarget(targets, targetId);
  const kindText = target
    ? lockI18nT(target.kind === "workspace" ? "targetKindWorkspace" : "targetKindSession")
    : lockI18nT("targetKindWorkspace");
  let reasonText = lockI18nT("lockedGlobal");
  if (reason === "target" || (scope === "target" && reason !== "manual")) {
    reasonText = lockI18nT("lockedTarget", { kind: kindText });
  } else if (reason === "idle") {
    reasonText = lockI18nT("lockedIdle");
  } else if (reason === "schedule") {
    reasonText = lockI18nT("lockedSchedule");
  } else if (reason === "startup") {
    reasonText = lockI18nT("lockedStartup");
  } else if (reason === "manual") {
    reasonText = lockI18nT("lockedManual");
  } else if (scope === "global") {
    reasonText = lockI18nT("lockedGlobal");
  }
  if (state && state.error === "wrong-password" && !errorKey) reasonText = reasonText;

  const errorText = errorKey ? lockI18nT(errorKey) : "";
  const attempts = failures > 0 && failures < 3 ? 3 - failures : 0;
  const remoteHint = !!(state && state.remote === true) || detectRemoteClient();
  const targetLabel = target ? target.label : targetId ? String(targetId) : "";

  const dimStyle = hideContent
    ? { background: "var(--dsw-alias-bg-layer-2,#1b1b1e)" }
    : {
        background: "var(--dsw-alias-bg-mask-1,rgba(0,0,0,.3))",
        backdropFilter: "blur(" + blurRadius + "px)",
        WebkitBackdropFilter: "blur(" + blurRadius + "px)",
      };

  return h(
    "div",
    {
      className: "dsh-lock-overlay" + (partial ? " dsh-lock-overlay-partial" : ""),
      role: "dialog",
      "aria-modal": partial ? "false" : "true",
      "aria-modal": "true",
      "aria-labelledby": "dsh-lock-title",
    },
    h("div", { className: "dsh-lock-dim" + (hideContent ? " dsh-lock-dim-opaque" : ""), style: dimStyle, "aria-hidden": "true" }),
    h(
      "div",
      { className: "dsh-lock-stage" },
      h(
        "div",
        { className: "dsh-lock-card" + (errorKey ? " dsh-lock-shake" : "") },
        h(
          "div",
          { className: "dsh-lock-icon", "aria-hidden": "true" },
          h(
            "svg",
            { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" },
            h("rect", { x: 4, y: 10, width: 16, height: 10, rx: 2 }),
            h("path", { d: "M8 10V7a4 4 0 0 1 8 0v3" }),
          ),
        ),
        h("h2", { className: "dsh-lock-title", id: "dsh-lock-title" }, lockI18nT("lockedTitle")),
        h("p", { className: "dsh-lock-reason" }, reasonText),
        targetLabel ? h("p", { className: "dsh-lock-target" }, lockI18nT("targetPrefix") + targetLabel) : null,
        partial ? h("p", { className: "dsh-lock-hint" }, lockI18nT("lockedTargetHint")) : null,
        h(
          "form",
          { className: "dsh-lock-form", onSubmit: handleSubmit, noValidate: true },
          h("input", {
            ref: inputRef,
            className: "dsh-lock-input",
            type: "password",
            autoComplete: "current-password",
            autoFocus: true,
            placeholder: lockI18nT("passwordPlaceholder"),
            "aria-label": lockI18nT("password"),
            value: password,
            disabled: busy || cooling,
            maxLength: 256,
            onChange: handlePasswordChange,
          }),
          errorKey ? h("p", { className: "dsh-lock-error", role: "alert" }, errorText) : null,
          attempts > 0 ? h("p", { className: "dsh-lock-attempts" }, lockI18nT("attemptsLeft", { count: attempts })) : null,
          h(
            "button",
            { className: "dsh-lock-submit", type: "submit", disabled: busy || cooling },
            busy ? lockI18nT("verifying") : lockI18nT("unlock"),
          ),
        ),
        remoteHint ? h("p", { className: "dsh-lock-remote" }, lockI18nT("remoteClientHint")) : null,
      ),
    ),
  );
}

function lockOverlayCreateRoot(container) {
  try {
    if (typeof lockCreateRoot === "function") return lockCreateRoot(container);
  } catch (error) {
    // fall through to the legacy renderer
  }
  try {
    if (ReactDOM && typeof ReactDOM.createRoot === "function") return ReactDOM.createRoot(container);
  } catch (error) {
    // fall through to the legacy renderer
  }
  return {
    render: function (element) {
      try {
        if (ReactDOM && typeof ReactDOM.render === "function") ReactDOM.render(element, container);
      } catch (error) {
        // ignore
      }
    },
    unmount: function () {
      try {
        if (ReactDOM && typeof ReactDOM.unmountComponentAtNode === "function") ReactDOM.unmountComponentAtNode(container);
      } catch (error) {
        // ignore
      }
    },
  };
}

function mountLockOverlay(engine) {
  let container = null;
  let root = null;
  try {
    if (typeof document === "undefined" || !document.body) return function () {};
    lockAppendStyles(LOCK_OVERLAY_CSS);
    container = document.getElementById("dsh-lock-overlay-root");
    if (!container) {
      container = document.createElement("div");
      container.id = "dsh-lock-overlay-root";
      container.style.display = "none";
      container.setAttribute("aria-hidden", "true");
      document.body.appendChild(container);
    }
    root = lockOverlayCreateRoot(container);
    root.render(h(LockOverlayView, { engine: engine }));
  } catch (error) {
    return function () {};
  }
  return function unmountLockOverlay() {
    try {
      if (root && typeof root.unmount === "function") root.unmount();
    } catch (error) {
      // ignore
    }
    try {
      if (container && container.parentNode) container.parentNode.removeChild(container);
    } catch (error) {
      // ignore
    }
    try {
      const body = document.body;
      if (body) {
        body.classList.remove("dsh-lock-locked");
        body.classList.remove("dsh-lock-hide");
      }
      const html = document.documentElement;
      if (html) {
        html.classList.remove("dsh-lock-locked");
        html.classList.remove("dsh-lock-hide");
        html.style.removeProperty("--dsh-lock-blur");
      }
    } catch (error) {
      // ignore
    }
    root = null;
    container = null;
  };
}
