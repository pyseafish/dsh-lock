// dsh-lock — smoke test for the generated browser bundle (lib/client.js).
//
// The DSH web client loads lib/client.js as one browser file: it registers a
// factory on window.__ModuleLoader__, and that factory receives a require() that
// only resolves Host-provided modules. There is no DOM in Node, so this test
// installs a minimal fake window/document/React/ReactDOM environment, captures
// the factory, runs apply(ctx) against a fake client context, and asserts the
// plugin wires itself up without throwing. The plugin's quality bar is that a
// single throw would take the whole DSH page down, so "apply does not throw" is
// the primary assertion here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const BUNDLE_URL = new URL("../lib/client.js", import.meta.url);
const hasBundle = existsSync(BUNDLE_URL);

// ---------------------------------------------------------------------------
// Minimal fake DOM
// ---------------------------------------------------------------------------

function makeElement(tag) {
  const el = {
    nodeType: 1,
    tagName: String(tag || "div").toUpperCase(),
    localName: String(tag || "div").toLowerCase(),
    id: "",
    className: "",
    textContent: "",
    innerHTML: "",
    innerText: "",
    value: "",
    type: "",
    checked: false,
    disabled: false,
    placeholder: "",
    title: "",
    style: {},
    dataset: {},
    attributes: {},
    children: [],
    childNodes: [],
    parentNode: null,
    scrollTop: 0,
    appendChild(child) {
      if (child) {
        this.children.push(child);
        this.childNodes.push(child);
        child.parentNode = this;
      }
      return child;
    },
    insertBefore(child) {
      return this.appendChild(child);
    },
    removeChild(child) {
      const index = this.children.indexOf(child);
      if (index >= 0) {
        this.children.splice(index, 1);
        this.childNodes.splice(index, 1);
        if (child) child.parentNode = null;
      }
      return child;
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
      if (name === "id") this.id = String(value);
    },
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null;
    },
    removeAttribute(name) {
      delete this.attributes[name];
    },
    addEventListener() {},
    removeEventListener() {},
    focus() {},
    blur() {},
    click() {},
    contains() {
      return false;
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    getBoundingClientRect() {
      return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
    },
    getClientRects() {
      return [];
    },
    setProperty(name, value) {
      this.style[name] = value;
    },
  };
  return el;
}

function findById(root, id) {
  if (!root || typeof root !== "object") return null;
  if (root.id === id) return root;
  const kids = root.children || root.childNodes || [];
  for (const kid of kids) {
    const found = findById(kid, id);
    if (found) return found;
  }
  return null;
}

function makeStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(String(key), String(value));
    },
    removeItem(key) {
      map.delete(String(key));
    },
    clear() {
      map.clear();
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
  };
}

// ---------------------------------------------------------------------------
// Stub React / ReactDOM (the only Host modules the bundle may require)
// ---------------------------------------------------------------------------

function makeReactStub() {
  const Fragment = Symbol.for("react.fragment");
  const StrictMode = Symbol.for("react.strict_mode");
  const noopSetState = () => {};
  const React = {
    version: "18.3.1",
    Fragment,
    StrictMode,
    createElement(type, props, ...children) {
      const nextProps = Object.assign({}, props || {});
      if (children.length === 1) nextProps.children = children[0];
      else if (children.length > 1) nextProps.children = children;
      const element = { $$typeof: Symbol.for("react.element"), type, props: nextProps, key: null, ref: null };
      if (props && props.key != null) element.key = props.key;
      if (props && props.ref != null) element.ref = props.ref;
      return element;
    },
    cloneElement(element, extraProps) {
      return Object.assign({}, element, { props: Object.assign({}, element.props, extraProps) });
    },
    isValidElement(element) {
      return Boolean(element && typeof element === "object" && element.$$typeof === Symbol.for("react.element"));
    },
    useState(initial) {
      // Effects are never executed in this harness: return the initial value.
      return [typeof initial === "function" ? initial() : initial, noopSetState];
    },
    useReducer(reducer, initialArg) {
      return [typeof initialArg === "function" ? initialArg() : initialArg, noopSetState];
    },
    useEffect() {},
    useLayoutEffect() {},
    useInsertionEffect() {},
    useRef(initial) {
      return { current: initial };
    },
    useMemo(factory) {
      return factory();
    },
    useCallback(fn) {
      return fn;
    },
    useSyncExternalStore(getSnapshot) {
      return getSnapshot();
    },
    useId() {
      return "test-id";
    },
    useContext(context) {
      return context && "_currentValue" in context ? context._currentValue : {};
    },
    memo(component) {
      return component;
    },
    forwardRef(render) {
      return render;
    },
    createContext(defaultValue) {
      return { Provider: Symbol.for("react.provider"), Consumer: Symbol.for("react.consumer"), _currentValue: defaultValue };
    },
    Children: {
      map(children, fn) {
        if (Array.isArray(children)) return children.map((child, index) => fn(child, index));
        return children == null ? [] : [fn(children, 0)];
      },
      forEach(children, fn) {
        if (Array.isArray(children)) children.forEach(fn);
        else if (children != null) fn(children, 0);
      },
      toArray(children) {
        if (Array.isArray(children)) return children;
        return children == null ? [] : [children];
      },
      count(children) {
        if (Array.isArray(children)) return children.length;
        return children == null ? 0 : 1;
      },
      only(children) {
        return children;
      },
    },
  };
  return React;
}

function makeReactDomStub() {
  const createRoot = (container) => ({
    render(element) {
      container.__renderCount = (container.__renderCount || 0) + 1;
      container.__renderedElement = element;
    },
    unmount() {
      container.__unmounted = true;
    },
  });
  return {
    version: "18.3.1",
    createRoot,
    render(element, container) {
      container.__renderCount = (container.__renderCount || 0) + 1;
      container.__renderedElement = element;
    },
    hydrate(element, container) {
      container.__renderedElement = element;
    },
    unmountComponentAtNode(container) {
      container.__renderedElement = null;
      return true;
    },
    findDOMNode() {
      return null;
    },
    createPortal(element) {
      return element;
    },
  };
}

// ---------------------------------------------------------------------------
// Fake client context
// ---------------------------------------------------------------------------

const CONFIG_DEFAULTS = {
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
  lockState: "{}",
};

function makeForm() {
  let snapshot = Object.assign({}, CONFIG_DEFAULTS);
  const listeners = new Set();
  // Some form implementations expose { values, ... }; this getter makes both
  // snapshot.enabled and snapshot.values.enabled work without recursion.
  Object.defineProperty(snapshot, "values", {
    enumerable: false,
    configurable: true,
    get() {
      return snapshot;
    },
  });
  const notify = () => {
    for (const fn of Array.from(listeners)) {
      try {
        fn();
      } catch (error) {
        // A subscriber throwing must not break set().
      }
    }
  };
  return {
    writable: true,
    readable: true,
    getSnapshot() {
      return snapshot;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    set(field, value) {
      snapshot = Object.assign({}, snapshot, { [field]: value });
      Object.defineProperty(snapshot, "values", {
        enumerable: false,
        configurable: true,
        get() {
          return snapshot;
        },
      });
      notify();
      return true;
    },
    unset(field) {
      const next = Object.assign({}, snapshot);
      delete next[field];
      snapshot = next;
      notify();
      return true;
    },
    mutate(updater) {
      const next = typeof updater === "function" ? updater(snapshot) : updater;
      if (next && typeof next === "object") {
        snapshot = Object.assign({}, snapshot, next);
        notify();
      }
      return true;
    },
    get(field) {
      return snapshot[field];
    },
  };
}

function makeFakeEngine(ctx) {
  const state = {
    ready: true,
    settings: Object.assign({}, CONFIG_DEFAULTS),
    targets: {},
    locked: false,
    scope: null,
    targetId: null,
    reason: null,
    error: null,
    remote: false,
    remoteBypass: false,
  };
  const listeners = new Set();
  return {
    ctx,
    state,
    async start() {},
    dispose() {},
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    getState() {
      return Object.assign({}, state);
    },
    lockNow() {},
    async tryUnlock() {
      return { ok: false, error: "wrong-password" };
    },
    async hashPassword() {
      return { salt: "00".repeat(16), hash: "11".repeat(32), iterations: 210000 };
    },
    async setGlobalPassword() {},
    async verifyGlobalPassword() {
      return false;
    },
    async setTargetPassword() {},
    removeTarget() {},
    async setField() {
      return true;
    },
    getActiveTarget() {
      return null;
    },
    onActivity() {},
  };
}

function makeCtx(form, registrations, capturedEffects) {
  const ctx = {
    configForms: {
      get(namespace) {
        assert.equal(namespace, "dsh-lock", "configForms.get must be asked for the dsh-lock namespace");
        return form;
      },
    },
    slots: {
      inject(name, fn) {
        const result = fn();
        return typeof result === "function" ? result : () => {};
      },
      register(options, component) {
        registrations.push({ options, component });
        return { dispose() {} };
      },
    },
    locale: {
      register(namespace, dictionary) {
        return () => {};
      },
      bind(namespace) {
        return (key) => key;
      },
    },
    effect(fn) {
      const disposer = fn();
      if (typeof disposer === "function") capturedEffects.push(disposer);
      return () => {};
    },
    get() {
      return undefined;
    },
    inject() {},
  };
  return ctx;
}

// ---------------------------------------------------------------------------
// Timer tracking: the plugin must clean up after itself; anything left over is
// cleared here so a leaked setInterval cannot hang the test process.
// ---------------------------------------------------------------------------

function installTimerTracking() {
  const original = {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    setInterval: globalThis.setInterval,
    clearInterval: globalThis.clearInterval,
  };
  const timeouts = new Set();
  const intervals = new Set();
  const wrapped = {
    setTimeout(fn, ms, ...args) {
      const id = original.setTimeout(fn, ms, ...args);
      timeouts.add(id);
      return id;
    },
    clearTimeout(id) {
      timeouts.delete(id);
      return original.clearTimeout(id);
    },
    setInterval(fn, ms, ...args) {
      const id = original.setInterval(fn, ms, ...args);
      intervals.add(id);
      return id;
    },
    clearInterval(id) {
      intervals.delete(id);
      return original.clearInterval(id);
    },
  };
  globalThis.setTimeout = wrapped.setTimeout;
  globalThis.clearTimeout = wrapped.clearTimeout;
  globalThis.setInterval = wrapped.setInterval;
  globalThis.clearInterval = wrapped.clearInterval;
  return {
    wrapped,
    cleanup() {
      for (const id of timeouts) original.clearTimeout(id);
      for (const id of intervals) original.clearInterval(id);
      timeouts.clear();
      intervals.clear();
      globalThis.setTimeout = original.setTimeout;
      globalThis.clearTimeout = original.clearTimeout;
      globalThis.setInterval = original.setInterval;
      globalThis.clearInterval = original.clearInterval;
    },
  };
}

if (!hasBundle) {
  test("bundle apply() smoke test", { skip: "lib/client.js has not been built yet (the Lead runs scripts/build-client.mjs)" }, () => {});
} else {
  test("lib/client.js registers dsh-lock and apply() wires the plugin without throwing", async () => {
    const saved = {};
    const setGlobal = (name, value) => {
      saved[name] = Object.prototype.hasOwnProperty.call(globalThis, name) ? globalThis[name] : undefined;
      globalThis[name] = value;
    };

    const timers = installTimerTracking();

    // --- fake window/document -------------------------------------------------
    const head = makeElement("head");
    const body = makeElement("body");
    const documentStub = {
      nodeType: 9,
      head,
      body,
      documentElement: makeElement("html"),
      readyState: "complete",
      visibilityState: "visible",
      hidden: false,
      cookie: "",
      createElement(tag) {
        return makeElement(tag);
      },
      createElementNS(_namespace, tag) {
        return makeElement(tag);
      },
      createTextNode(text) {
        return { nodeType: 3, textContent: String(text), parentNode: null };
      },
      createDocumentFragment() {
        return makeElement("fragment");
      },
      getElementById(id) {
        return findById(head, id) || findById(body, id);
      },
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
      addEventListener() {},
      removeEventListener() {},
      getElementsByTagName() {
        return [];
      },
    };

    let capturedEntry = null;
    const windowStub = {
      document: documentStub,
      location: {
        protocol: "http:",
        hostname: "127.0.0.1",
        host: "127.0.0.1:9338",
        port: "9338",
        href: "http://127.0.0.1:9338/",
        origin: "http://127.0.0.1:9338",
        pathname: "/",
        hash: "",
        search: "",
      },
      localStorage: makeStorage(),
      sessionStorage: makeStorage(),
      navigator: { userAgent: "node-dsh-lock-test", language: "en-US", languages: ["en-US"] },
      devicePixelRatio: 1,
      innerWidth: 1280,
      innerHeight: 800,
      addEventListener() {},
      removeEventListener() {},
      getComputedStyle() {
        return { getPropertyValue() { return ""; } };
      },
      matchMedia() {
        return { matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} };
      },
      requestAnimationFrame() {
        return 0;
      },
      cancelAnimationFrame() {},
      MutationObserver: class {
        observe() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
      },
      __ModuleLoader__: {
        load(entry) {
          capturedEntry = entry;
        },
      },
    };
    windowStub.self = windowStub;
    windowStub.top = windowStub;
    windowStub.parent = windowStub;

    setGlobal("window", windowStub);
    setGlobal("document", documentStub);
    setGlobal("location", windowStub.location);
    setGlobal("localStorage", windowStub.localStorage);
    setGlobal("self", windowStub);

    const cleanup = [];
    try {
      // --- evaluate the bundle (top-level): it calls window.__ModuleLoader__.load
      const bundle = readFileSync(BUNDLE_URL, "utf8");
      const runBundle = new Function(bundle + "\n//# sourceURL=dsh-lock-client-bundle.js");
      runBundle();

      assert.ok(capturedEntry, "bundle must call window.__ModuleLoader__.load");
      assert.equal(capturedEntry.id, "dsh-lock", "bundle must register the module id 'dsh-lock'");
      assert.equal(typeof capturedEntry.factory, "function", "bundle must provide a factory function");

      // --- fake Host modules / require
      const React = makeReactStub();
      const ReactDOM = makeReactDomStub();
      const fakeRequire = (id) => {
        if (id === "react") return React;
        if (id === "react-dom") return ReactDOM;
        if (id === "react-dom/client") return ReactDOM;
        if (id === "@deepseek-ai/dsh-client-ui-primitives") throw new Error("primitives not installed in test harness");
        throw new Error("unexpected require(" + JSON.stringify(id) + ") in the dsh-lock bundle");
      };

      // --- the module factory must not throw
      const exportsObject = capturedEntry.factory(fakeRequire);
      assert.ok(exportsObject && typeof exportsObject === "object", "factory must return module.exports");
      assert.equal(typeof exportsObject.apply, "function", "bundle must export apply()");
      assert.ok(Array.isArray(exportsObject.inject), "bundle must export an inject array");
      for (const service of ["slots", "locale", "configForms"]) {
        assert.ok(exportsObject.inject.includes(service), "inject array must include " + service);
      }

      // --- apply(ctx) against a working fake context
      const form = makeForm();
      const registrations = [];
      const capturedEffects = [];
      const ctx = makeCtx(form, registrations, capturedEffects);

      exportsObject.apply(ctx);

      // 1. A settings section with id 'lock' and a component was registered.
      const section = registrations.find(
        (registration) => registration.options && registration.options.name === "settings.section" && registration.options.id === "lock",
      );
      assert.ok(section, "apply() must register a settings.section with id 'lock'");
      assert.equal(typeof section.component, "function", "the settings section must receive a component function");
      assert.equal(section.options.order, 90, "settings section order must be 90");

      // 2. The overlay container was appended to the fake document.
      const overlay = documentStub.getElementById("dsh-lock-overlay-root");
      assert.ok(overlay, "mountLockOverlay must append #dsh-lock-overlay-root to document.body");
      assert.equal(overlay.parentNode, body, "the overlay container must be appended to body");

      // 3. ReactDOM.createRoot was asked to render into the overlay container.
      assert.ok((overlay.__renderCount || 0) >= 1, "the overlay React root must render at least once");

      // 4. The overlay element, if it is a plain component, still renders (an
      // unlocked overlay may legitimately render null).
      const overlayElement = overlay.__renderedElement;
      if (overlayElement && typeof overlayElement === "object" && typeof overlayElement.type === "function") {
        const fakeEngine = makeFakeEngine(ctx);
        const overlayTree = overlayElement.type(Object.assign({}, overlayElement.props, { engine: fakeEngine }));
        assert.ok(overlayTree === null || typeof overlayTree === "object", "the overlay component must return null or an element tree");
      }

      // 5. The settings component renders an element tree with an engine prop.
      const fakeEngine = makeFakeEngine(ctx);
      const settingsTree = section.component({ engine: fakeEngine });
      assert.ok(settingsTree && typeof settingsTree === "object", "LockSettingsSection must return an element tree");
      assert.ok("type" in settingsTree && "props" in settingsTree, "the settings tree must look like a React element");

      // 6. Applying with a locked engine state must also not throw (overlay path).
      fakeEngine.state.locked = true;
      fakeEngine.state.ready = true;
      if (overlayElement && typeof overlayElement === "object" && typeof overlayElement.type === "function") {
        assert.doesNotThrow(() => overlayElement.type(Object.assign({}, overlayElement.props, { engine: fakeEngine })));
      }

      // 7. Disposing every effect must not throw (engine.dispose / overlay unmount).
      for (const disposer of capturedEffects.reverse()) {
        assert.doesNotThrow(() => disposer(), "effect disposers must not throw");
      }
    } finally {
      timers.cleanup();
      for (const disposer of cleanup.reverse()) {
        try {
          disposer();
        } catch (error) {
          // ignore
        }
      }
      for (const [name, value] of Object.entries(saved)) {
        if (value === undefined) delete globalThis[name];
        else globalThis[name] = value;
      }
    }
  });
}
