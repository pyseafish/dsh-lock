// dsh-lock browser bundle prelude (source: src/client/prelude.js)
// Generated file: do not edit lib/client.js by hand; run `node scripts/build-client.mjs`.
//
// The DSH client module loader serves exactly one browser file per package.
// `require` only resolves Host-provided modules, so every source file in
// src/client/ is concatenated into a single factory and shares this scope.

const React = require("react");
const ReactDOM = require("react-dom");
// The official React root entry (dsh-client-ui-renderer uses the same module);
// it is one of the shell's static seed modules, so no manifest declaration is
// needed. Fall back to react-dom's legacy re-export when it is unavailable.
let ReactDOMClient;
try {
  ReactDOMClient = require("react-dom/client");
} catch (error) {
  ReactDOMClient = undefined;
}
const lockCreateRoot =
  (ReactDOMClient && typeof ReactDOMClient.createRoot === "function" && ReactDOMClient.createRoot) ||
  (ReactDOM && typeof ReactDOM.createRoot === "function" && ReactDOM.createRoot) ||
  undefined;
const lockFlushSync =
  (ReactDOMClient && typeof ReactDOMClient.flushSync === "function" && ReactDOMClient.flushSync) ||
  (ReactDOM && typeof ReactDOM.flushSync === "function" && ReactDOM.flushSync) ||
  undefined;
const h = React.createElement;

// Above the Settings overlay (z-index 1000) and every shell layer.
const LOCK_Z_INDEX = 2147483000;

let primitives;
try {
  primitives = require("@deepseek-ai/dsh-client-ui-primitives");
} catch (error) {
  // Optional: the lock UI must keep working without the primitives bundle.
  primitives = undefined;
}

const LOCK_NS = "dsh-lock";

// Small DOM/style helpers shared by the overlay and the settings page.
function lockEl(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

// Inject the plugin stylesheet once. All rules are scoped under .dsh-lock-* or
// #dsh-lock-overlay-root so they cannot disturb the host page.
function injectLockStyles(css) {
  if (document.getElementById("dsh-lock-styles")) return;
  const style = document.createElement("style");
  style.id = "dsh-lock-styles";
  style.textContent = css;
  document.head.appendChild(style);
}

// Best-effort remote client detection: the desktop shell injects dshDesktop;
// a plain browser on loopback is treated as local, anything else as remote.
function detectRemoteClient() {
  try {
    if ("dshDesktop" in globalThis) return false;
  } catch (error) {
    // ignore
  }
  try {
    const loc = globalThis.location;
    if (!loc) return false;
    const host = String(loc.hostname || "");
    if (host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]") return false;
    return true;
  } catch (error) {
    return false;
  }
}

function lockDetectDesktopClient() {
  try {
    return "dshDesktop" in globalThis;
  } catch (error) {
    return false;
  }
}

function lockRandomId(prefix) {
  try {
    const bytes = new Uint8Array(8);
    globalThis.crypto.getRandomValues(bytes);
    return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch (error) {
    return prefix + Math.random().toString(16).slice(2, 18);
  }
}
