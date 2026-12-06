// dsh-lock — regression test for the invisible full-screen hit target.
//
// Bug (reported by the user on 2026-12-06): after the desktop app loaded the
// plugin, the whole window stopped responding to clicks while no lock screen
// was visible. Cause: #dsh-lock-overlay-root is mounted permanently and was
// styled position:fixed;inset:0;z-index:2147483000;pointer-events:auto. An
// empty (unlocked, rendering null) portal therefore swallowed every pointer
// event in the app, even though nothing was painted.
//
// Contract covered here:
//   1. The portal root itself must be pointer-events:none.
//   2. Only the real dialog surface (.dsh-lock-overlay, rendered while locked)
//      may become pointer-events:auto, because pointer-events is inherited.
//   3. The portal is display:none until a lock is active and is toggled by
//      the overlay component, so the browser hit-test tree never contains an
//      empty full-screen layer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const OVERLAY_SRC = readFileSync(new URL("../src/client/lock-overlay.js", import.meta.url), "utf8");
const BUNDLE = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");

// The CSS rules are built as concatenated string literals, so take the source
// fragment that starts at the selector and stop at the end of the literal.
function ruleFragment(source, selector) {
  const start = source.indexOf(selector + "{");
  if (start < 0) return null;
  const end = source.indexOf('",', start);
  return source.slice(start, end < 0 ? start + 400 : end);
}

function assertContract(source, label) {
  const rootRule = ruleFragment(source, "#dsh-lock-overlay-root");
  assert.ok(rootRule, label + ": must style #dsh-lock-overlay-root");
  assert.match(rootRule, /pointer-events:none/, label + ": the overlay portal root must be pointer-events:none");

  const dialogRule = ruleFragment(source, ".dsh-lock-overlay");
  assert.ok(dialogRule, label + ": must style .dsh-lock-overlay");
  assert.match(dialogRule, /pointer-events:auto/, label + ": .dsh-lock-overlay must re-enable pointer events while locked");
  assert.match(dialogRule, /position:absolute/, label + ": .dsh-lock-overlay must cover the viewport");
}

test("the overlay portal never swallows clicks while unlocked (source)", () => {
  assertContract(OVERLAY_SRC, "src/client/lock-overlay.js");
});

test("the built bundle carries the pointer-events contract", () => {
  assertContract(BUNDLE, "lib/client.js");
  // rule 3: initial hidden state + state-driven toggle
  assert.match(BUNDLE, /container\.style\.display = "none"/, "the portal must start hidden");
  assert.match(BUNDLE, /element\.style\.display = locked \? "block" : "none"/, "the portal display must follow the lock state");
});
