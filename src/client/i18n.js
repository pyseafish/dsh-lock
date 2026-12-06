// dsh-lock i18n dictionary + shared UI helpers (source: src/client/i18n.js)
// Registered by index.js as ctx.locale.register(LOCK_NS, LOCK_I18N).
// Keep this flat: { en: {...}, zh: {...} }, one string per key, {name}
// placeholders are interpolated by the locale service.

// ---- shared helpers (used by lock-overlay.js and settings-page.js) ----

// Current UI language: the DSH locale service sets <html lang> to the active
// locale (e.g. "zh-CN"), so this follows the user setting without a t() prop.
function lockI18nLang() {
  try {
    const raw = document.documentElement.lang || (globalThis.navigator && navigator.language) || "en";
    return String(raw).toLowerCase().indexOf("zh") === 0 ? "zh" : "en";
  } catch (error) {
    return "en";
  }
}

function lockI18nT(key, params) {
  const lang = lockI18nLang();
  const dict = LOCK_I18N[lang] || LOCK_I18N.en;
  let template = dict[key];
  if (template === undefined) template = LOCK_I18N.en[key];
  if (template === undefined) return String(key);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, function (match, name) {
    return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match;
  });
}

// Style chunks: overlay and settings page each contribute CSS to the single
// plugin <style> element without clobbering each other's rules.
const LOCK_STYLE_CHUNKS = [];
function lockAppendStyles(css) {
  if (typeof document === "undefined" || typeof css !== "string" || !css) return;
  if (LOCK_STYLE_CHUNKS.indexOf(css) !== -1) return;
  LOCK_STYLE_CHUNKS.push(css);
  try {
    const existing = document.getElementById("dsh-lock-styles");
    if (existing) {
      existing.textContent = LOCK_STYLE_CHUNKS.join("\n");
      return;
    }
    injectLockStyles(LOCK_STYLE_CHUNKS.join("\n"));
  } catch (error) {
    // Styling is best effort; never break the page over a <style> tag.
  }
}

function lockNum(value, fallback) {
  const n = Number(value);
  return isFinite(n) ? n : fallback;
}

function lockBool(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

function lockClamp(value, min, max) {
  const n = lockNum(value, min);
  return Math.min(max, Math.max(min, n));
}

function lockReadSettings(state) {
  const settings = state && state.settings;
  return settings && typeof settings === "object" ? settings : {};
}

// Persisted target map -> [{kind, id, label, key}]. Tolerates a JSON string,
// an object map or an array, and never throws on malformed config.
function lockParseTargets(raw) {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (error) {
      return [];
    }
  }
  if (!value || typeof value !== "object") return [];
  const list = [];
  const push = function (item, key) {
    if (!item || typeof item !== "object") return;
    const keyText = typeof key === "string" ? key : "";
    let kind = item.kind === "workspace" || item.kind === "session" ? item.kind : "";
    if (!kind) kind = keyText.indexOf("workspace:") === 0 ? "workspace" : "session";
    let id = item.id === undefined || item.id === null ? "" : String(item.id);
    if (!id && keyText) id = keyText.slice(keyText.indexOf(":") + 1);
    const label = item.label === undefined || item.label === null || item.label === "" ? id : String(item.label);
    list.push({
      kind: kind,
      id: id,
      label: label,
      key: keyText || kind + ":" + id,
      useGlobal: item.useGlobal === true,
      hasPassword: item.useGlobal === true || (typeof item.hash === "string" && item.hash.length > 0),
    });
  };
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) push(value[i], "");
  } else {
    const keys = Object.keys(value);
    for (let i = 0; i < keys.length; i += 1) push(value[keys[i]], keys[i]);
  }
  list.sort(function (a, b) {
    if (a.kind !== b.kind) return a.kind === "workspace" ? -1 : 1;
    return a.label.localeCompare(b.label);
  });
  return list;
}

function lockTargetList(state) {
  if (!state || typeof state !== "object") return [];
  if (state.targets !== undefined && state.targets !== null) return lockParseTargets(state.targets);
  const settings = state.settings;
  return settings && typeof settings === "object" ? lockParseTargets(settings.targets) : [];
}

function lockFindTarget(list, targetId) {
  if (!targetId || !Array.isArray(list)) return null;
  const wanted = String(targetId);
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].id === wanted || list[i].key === wanted) return list[i];
  }
  return null;
}

// Stable snapshot wrapper: engine.getState() is expected to be stable, but a
// defensive cache keeps useSyncExternalStore from looping if it is not.
const LOCK_STATE_CACHE = typeof WeakMap === "function" ? new WeakMap() : null;
const LOCK_EMPTY_STATE = { ready: false, settings: {}, targets: null, locked: false };

function lockReadState(engine) {
  try {
    if (engine && typeof engine.getState === "function") {
      const state = engine.getState();
      if (state && typeof state === "object") return state;
    }
  } catch (error) {
    // fall through to the empty state
  }
  return LOCK_EMPTY_STATE;
}

function lockStableState(engine) {
  const raw = lockReadState(engine);
  if (!LOCK_STATE_CACHE || !engine) return raw;
  let key = null;
  try {
    key = JSON.stringify([
      raw.ready, raw.locked, raw.scope, raw.targetId, raw.reason, raw.remote,
      raw.remoteBypass, raw.error, raw.writable, raw.settings, raw.targets,
      raw.activeTarget, raw.failures, raw.lockoutUntil,
    ]);
  } catch (error) {
    key = null;
  }
  if (key === null) return raw;
  const previous = LOCK_STATE_CACHE.get(engine);
  if (previous && previous.key === key) return previous.state;
  LOCK_STATE_CACHE.set(engine, { key: key, state: raw });
  return raw;
}

const LOCK_I18N = {
  en: {
    nav: "Password lock",
    title: "Password lock",
    subtitle: "Lock DSH behind a password. Global, workspace and session passwords, auto-lock after inactivity and a daily lock window.",
    groupGeneral: "General",
    enabled: "Enable password lock",
    enabledHint: "Turn all lock features on or off.",
    globalTitle: "Global password",
    globalHint: "A global password protects the whole app and is asked for at startup.",
    globalLockLabel: "Ask for the global password at startup",
    globalSet: "Set password",
    globalChange: "Change password",
    globalRemove: "Remove password",
    globalNone: "No global password is set yet.",
    globalNotConfigured: "Set a global password to make the global lock effective.",
    currentTargetLabel: "Current workspace / session",
    lockNow: "Lock now",
    password: "Password",
    confirm: "Confirm password",
    save: "Save",
    cancel: "Cancel",
    wrongPassword: "Wrong password.",
    unlock: "Unlock",
    verifying: "Unlocking...",
    lockedTitle: "DSH is locked",
    lockedGlobal: "Enter the global password to continue.",
    lockedTarget: "This {kind} is password protected.",
    lockedIdle: "DSH locked itself after inactivity.",
    lockedSchedule: "DSH is locked for the scheduled time window.",
    lockedStartup: "Enter the password to use DSH.",
    lockedManual: "DSH was locked manually.",
    lockedNoPassword: "No password is configured for this lock.",
    lockedTargetHint: "The sidebar stays available: switch to another workspace or session to continue.",
    useGlobalPassword: "Use the global password",
    useGlobalPasswordHint: "This {kind} unlocks with the global password.",
    useGlobalUnavailable: "Set a global password first to reuse it here.",
    usesGlobalBadge: "Global password",
    ownPasswordBadge: "Own password",
    badgeSet: "Set",
    badgeUnset: "Not set",
    globalLockHint: "Ask for the global password when DSH starts.",
    lockNowHint: "Lock DSH now.",
    lockUnavailable: "No password lock is available to apply.",
    targetsHint: "Protect individual workspaces and sessions. While one of them is locked, the sidebar stays usable.",
    pickTargetHint: "Or pick any workspace or session:",
    modeOwn: "Own password",
    useGlobalSaved: "This {kind} now uses the global password.",
    scheduleEnableLabel: "Daily lock window",
    autoLockOff: "Off",
    appearanceHint: "How the lock screen looks.",
    targetFormPasswordHint: "At least {min} characters.",
    targetPrefix: "Target: ",
    targetKindWorkspace: "workspace",
    targetKindSession: "session",
    passwordPlaceholder: "Enter password",
    attemptsLeft: "{count} attempts left",
    cooldown: "Too many attempts. Wait a moment and try again.",
    remoteClientHint: "Remote connection: this unlock only applies to this browser.",
    targetsTitle: "Workspace and session passwords",
    targetsWorkspace: "Require a password for protected workspaces",
    targetsSession: "Require a password for protected sessions",
    targetsEmpty: "No workspace or session password is set yet.",
    targetsConfigured: "Protected targets",
    setForCurrentWorkspace: "Set password for current workspace",
    setForCurrentSession: "Set password for current session",
    noActiveTarget: "Open a workspace or session first, then set its password.",
    currentTarget: "Current target: {label}",
    selectWorkspace: "Choose a workspace",
    selectSession: "Choose a session",
    setTargetPassword: "Set password",
    targetHasPassword: "password set",
    targetNoPassword: "no password",
    targetFormTitle: "Set password for {label}",
    remove: "Remove",
    targetLabel: "Name",
    targetKind: "Kind",
    targetId: "ID",
    workspaceLabel: "Workspace",
    sessionLabel: "Session",
    autoLock: "Auto-lock",
    autoLockLabel: "Lock after inactivity",
    autoLockHint: "Minutes without keyboard or pointer activity before DSH locks. 0 disables auto-lock.",
    minutes: "minutes",
    schedule: "Lock window",
    scheduleHint: "Lock DSH every day inside this time window. Times are local; the window may wrap past midnight.",
    scheduleStart: "Start",
    scheduleEnd: "End",
    remote: "Remote access",
    remoteLabel: "Allow remote access while locked",
    remoteHint: "On: remote web and dshgo clients stay usable while DSH is locked locally. Off: remote clients see the lock screen and non-owner Remote API calls are denied. Host-side in-process integrations are not affected.",
    appearance: "Appearance",
    blur: "Blur strength",
    blurHint: "Backdrop blur of the lock screen, in pixels.",
    hideContent: "Hide content completely",
    hideContentHint: "Replace the blurred background with an opaque layer so nothing behind the lock screen is visible.",
    footer: "This is a screen lock, not disk encryption. Password hashes stay in the DSH profile config; anyone with access to the profile files can replace them.",
    notReady: "Loading settings...",
    readOnly: "These settings are read-only in this profile.",
    passwordTooShort: "Use at least {min} characters.",
    passwordMismatch: "The passwords do not match.",
    passwordSet: "Password set.",
    passwordChanged: "Password changed.",
    passwordRemoved: "Password removed.",
    targetAdded: "Target password saved.",
    targetRemoved: "Target password removed.",
    saveFailed: "Could not save. Try again.",
    hashFailed: "This browser cannot hash the password.",
  },
  zh: {
    nav: "密码锁",
    title: "密码锁",
    subtitle: "用密码锁住 DSH：全局、工作区与会话密码、无操作自动锁定和每日锁定时段。",
    groupGeneral: "通用",
    enabled: "启用密码锁",
    enabledHint: "关闭后所有锁定功能都不生效。",
    globalTitle: "全局密码",
    globalHint: "全局密码保护整个应用，启动 DSH 时需要输入。",
    globalLockLabel: "启动时要求输入全局密码",
    globalSet: "设置密码",
    globalChange: "更改密码",
    globalRemove: "移除密码",
    globalNone: "尚未设置全局密码。",
    globalNotConfigured: "请先设置全局密码，全局锁定才会生效。",
    currentTargetLabel: "当前工作区/会话",
    lockNow: "立即锁定",
    password: "密码",
    confirm: "确认密码",
    save: "保存",
    cancel: "取消",
    wrongPassword: "密码错误。",
    unlock: "解锁",
    verifying: "正在解锁...",
    lockedTitle: "DSH 已锁定",
    lockedGlobal: "输入全局密码以继续。",
    lockedTarget: "该{kind}受密码保护。",
    lockedIdle: "长时间无操作，DSH 已自动锁定。",
    lockedSchedule: "当前处于设定的锁定时段。",
    lockedStartup: "输入密码以使用 DSH。",
    lockedManual: "DSH 已被手动锁定。",
    lockedNoPassword: "尚未为此锁定配置密码。",
    lockedTargetHint: "侧边栏仍可使用：切换到其他工作区或会话即可继续。",
    useGlobalPassword: "使用全局密码",
    useGlobalPasswordHint: "该{kind}使用全局密码解锁。",
    useGlobalUnavailable: "请先设置全局密码，才能在这里复用。",
    usesGlobalBadge: "全局密码",
    ownPasswordBadge: "单独密码",
    badgeSet: "已设置",
    badgeUnset: "未设置",
    globalLockHint: "启动 DSH 时要求输入全局密码。",
    lockNowHint: "立即锁定 DSH。",
    lockUnavailable: "当前没有可用的密码锁。",
    targetsHint: "为单个工作区或会话设置密码；锁定时侧边栏仍可使用。",
    pickTargetHint: "或选择任意工作区或会话：",
    modeOwn: "单独密码",
    useGlobalSaved: "该{kind}已改为使用全局密码。",
    scheduleEnableLabel: "启用每日锁定时段",
    autoLockOff: "关闭",
    appearanceHint: "锁屏的外观。",
    targetFormPasswordHint: "至少 {min} 个字符。",
    targetPrefix: "目标：",
    targetKindWorkspace: "工作区",
    targetKindSession: "会话",
    passwordPlaceholder: "输入密码",
    attemptsLeft: "还剩 {count} 次尝试",
    cooldown: "尝试次数过多，请稍后再试。",
    remoteClientHint: "远程连接：解锁仅对当前浏览器生效。",
    targetsTitle: "工作区与会话密码",
    targetsWorkspace: "为受保护的工作区要求密码",
    targetsSession: "为受保护的会话要求密码",
    targetsEmpty: "尚未设置工作区或会话密码。",
    targetsConfigured: "已保护的目标",
    setForCurrentWorkspace: "为当前工作区设置密码",
    setForCurrentSession: "为当前会话设置密码",
    noActiveTarget: "请先打开一个工作区或会话，再为其设置密码。",
    currentTarget: "当前目标：{label}",
    selectWorkspace: "选择工作区",
    selectSession: "选择会话",
    setTargetPassword: "设置密码",
    targetHasPassword: "已设置密码",
    targetNoPassword: "未设置密码",
    targetFormTitle: "为 {label} 设置密码",
    remove: "移除",
    targetLabel: "名称",
    targetKind: "类型",
    targetId: "ID",
    workspaceLabel: "工作区",
    sessionLabel: "会话",
    autoLock: "自动锁定",
    autoLockLabel: "无操作后锁定",
    autoLockHint: "多少分钟无键盘或鼠标操作后锁定，0 表示关闭。",
    minutes: "分钟",
    schedule: "锁定时段",
    scheduleHint: "每天在此时间段内锁定 DSH。时间为本地时间，可跨午夜。",
    scheduleStart: "开始",
    scheduleEnd: "结束",
    remote: "远程访问",
    remoteLabel: "锁定时允许远程访问",
    remoteHint: "开启：本地锁定时，远程网页和 dshgo 客户端仍可使用。关闭：远程客户端会看到锁屏，非所有者的 Remote API 调用被拒绝。Host 进程内的集成不受影响。",
    appearance: "外观",
    blur: "模糊强度",
    blurHint: "锁屏背景的模糊像素值。",
    hideContent: "完全隐藏内容",
    hideContentHint: "用不透明层替代模糊背景，锁屏后看不到任何内容。",
    footer: "这只是屏幕锁，不是磁盘加密。密码哈希保存在 DSH 配置档案中，能访问该档案的人可以替换它。",
    notReady: "正在加载设置...",
    readOnly: "当前档案中的这些设置是只读的。",
    passwordTooShort: "至少需要 {min} 个字符。",
    passwordMismatch: "两次输入的密码不一致。",
    passwordSet: "密码已设置。",
    passwordChanged: "密码已更改。",
    passwordRemoved: "密码已移除。",
    targetAdded: "目标密码已保存。",
    targetRemoved: "目标密码已移除。",
    saveFailed: "保存失败，请重试。",
    hashFailed: "当前浏览器无法计算密码哈希。",
  },
};