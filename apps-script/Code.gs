/**
 * Albany Lions Marquee — Google Apps Script web app.
 *
 * Deploy twice (same project, two web app deployments):
 *   1. Admin  — Execute as Me, Who has access: Anyone in albany.esc14.net
 *   2. Config — Execute as Me, Who has access: Anyone
 *      TVs check in at:  <config deployment URL>?checkin=1&deviceId=...
 *      (The player adds those parameters for you.)
 *
 * Storage is Script Properties (no spreadsheet to set up or accidentally edit).
 */

var STATE_KEY = "marqueeState";

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  if (params.checkin || params.deviceId) {
    return serveCheckin(params);
  }
  if (params.config) {
    return servePlayerConfig(params);
  }
  if (isAdminUser()) {
    return serveAdmin();
  }
  return HtmlService.createHtmlOutput(
    "<!DOCTYPE html><html><head><meta charset='utf-8'><title>Albany Lions Marquee</title>" +
    "<style>body{font-family:Georgia,serif;background:#111;color:#fff;display:flex;" +
    "align-items:center;justify-content:center;height:100vh;margin:0;text-align:center}" +
    "h1{letter-spacing:.2em;font-weight:700}p{color:#bbb;max-width:28em;line-height:1.5}" +
    "code{color:#C8102E}</style></head><body><div><h1>ALBANY LIONS</h1>" +
    "<p>This address is the TV config endpoint. The hallway players check in on their own. " +
    "The control page is the other deployment, which is limited to Albany ISD accounts.</p>" +
    "</div></body></html>"
  ).setTitle("Albany Lions Marquee");
}

function serveAdmin() {
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("Albany Lions Marquee")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function servePlayerConfig(params) {
  var state = loadState();
  return jsonOrJsonp(buildPlayerConfig(state), params);
}

function serveCheckin(params) {
  return withLock(function () {
    var result = checkIn(loadState(), params, nowMs());
    saveState(result.state);
    return jsonOrJsonp(result.response, params);
  });
}

function jsonOrJsonp(data, params) {
  var json = JSON.stringify(data);
  var callback = sanitizeCallback((params && (params.callback || params.prefix)) || "");
  if (callback) {
    return ContentService.createTextOutput(callback + "(" + json + ")")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

function isAdminUser() {
  var email = "";
  try {
    email = Session.getActiveUser().getEmail() || "";
  } catch (err) {
    email = "";
  }
  return isAllowedEmail(email);
}

function requireAdmin() {
  if (!isAdminUser()) {
    throw new Error("Please sign in with your Albany ISD Google account (@albany.esc14.net).");
  }
}

function currentEmail_() {
  try { return Session.getActiveUser().getEmail() || ""; } catch (err) { return ""; }
}

function loadState() {
  var raw = "";
  var props;
  try {
    props = PropertiesService.getScriptProperties();
    raw = props.getProperty(STATE_KEY) || "";
  } catch (err) {
    raw = "";
  }
  if (!raw) return defaultState();
  return normalizeState(safeJsonParse(raw, defaultState()));
}

function saveState(state) {
  var props = PropertiesService.getScriptProperties();
  props.setProperty(STATE_KEY, JSON.stringify(normalizeState(state)));
  return normalizeState(state);
}

function withLock(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    return fn();
  } finally {
    try { lock.releaseLock(); } catch (err) {}
  }
}

function adminStatePayload(state) {
  return adminView(state, nowMs(), currentEmail_());
}

/** Called from the admin page. */
function getState() {
  requireAdmin();
  return withLock(function () {
    var state = expirePending(loadState(), nowMs());
    saveState(state);
    return adminStatePayload(state);
  });
}

function sendToAll(item, options) {
  requireAdmin();
  return withLock(function () {
    var state = loadState();
    var checked = validateItem(item || {});
    if (!checked.ok) return { ok: false, error: checked.error };
    state["default"] = checked.item;
    state.overrides = {};
    if (options && options.banner !== undefined) {
      state.banner = String(options.banner || "");
    }
    state = saveState(state);
    return adminStatePayload(state);
  });
}

function sendToTv(tvId, item) {
  requireAdmin();
  return withLock(function () {
    var state = loadState();
    var checked = validateItem(item || {});
    var result;
    if (!checked.ok) return { ok: false, error: checked.error };
    result = setScreenOverride(state, tvId, checked.item);
    if (!result.ok) return result;
    return adminStatePayload(saveState(result.state));
  });
}

function clearTv(tvId) {
  requireAdmin();
  return withLock(function () {
    var result = clearScreenOverride(loadState(), tvId);
    if (!result.ok) return result;
    return adminStatePayload(saveState(result.state));
  });
}

function renameTv(tvId, name) {
  requireAdmin();
  return withLock(function () {
    var result = renameScreen(loadState(), tvId, name);
    if (!result.ok) return result;
    return adminStatePayload(saveState(result.state));
  });
}

function approvePending(code, name) {
  requireAdmin();
  return withLock(function () {
    var result = approveScreen(loadState(), code, name, nowMs());
    if (!result.ok) return result;
    return adminStatePayload(saveState(result.state));
  });
}

function removeTv(tvId) {
  requireAdmin();
  return withLock(function () {
    var result = removeScreen(loadState(), tvId);
    if (!result.ok) return result;
    return adminStatePayload(saveState(result.state));
  });
}

function setBanner(text) {
  requireAdmin();
  return withLock(function () {
    var state = loadState();
    state.banner = String(text || "");
    if (state.banner.length > 280) state.banner = state.banner.slice(0, 280);
    state = saveState(state);
    return adminStatePayload(state);
  });
}

function setTvBanner(tvId, text, inherit) {
  requireAdmin();
  return withLock(function () {
    var result = setScreenBanner(loadState(), tvId, text, inherit);
    if (!result.ok) return result;
    return adminStatePayload(saveState(result.state));
  });
}

function saveLibraryItem(item) {
  requireAdmin();
  return withLock(function () {
    var state = loadState();
    var checked = validateItem(item || {});
    var name = String((item && item.name) || "").trim();
    var entry, i, replaced;
    if (!name) return { ok: false, error: "Please give this saved item a name, like Daily Announcements." };
    if (name.length > 60) name = name.slice(0, 60);
    if (!checked.ok) return { ok: false, error: checked.error };
    entry = {
      id: String((item && item.id) || makeId()),
      name: name,
      type: checked.item.type,
      url: checked.item.url,
      delayms: checked.item.delayms,
      items: checked.item.items
    };
    replaced = false;
    for (i = 0; i < state.library.length; i++) {
      if (state.library[i].id === entry.id || (state.library[i].name === name && state.library[i].url === entry.url)) {
        state.library[i] = entry;
        replaced = true;
        break;
      }
    }
    if (!replaced) state.library.push(entry);
    state = saveState(state);
    return adminStatePayload(state);
  });
}

function deleteLibraryItem(id) {
  requireAdmin();
  return withLock(function () {
    var state = loadState();
    var wanted = String(id || "");
    var kept = [];
    var i;
    for (i = 0; i < state.library.length; i++) {
      if (String(state.library[i].id) !== wanted) kept.push(state.library[i]);
    }
    state.library = kept;
    state = saveState(state);
    return adminStatePayload(state);
  });
}

/** Lets the admin page reuse the same link checks as the server. */
function checkLink(url) {
  requireAdmin();
  return detectLink(url);
}
