/**
 * Pure helpers for the Albany Lions marquee admin app.
 * Kept free of Apps Script services so the same functions can be unit-tested in Node.
 */

var ALLOWED_DOMAIN = "albany.esc14.net";
var DEFAULT_DELAY_MS = 8000;
var DEFAULT_POLL_SECONDS = 60;
var DEFAULT_RELOAD_HOUR = 3;
var SCHEMA_VERSION = 2;
var MAX_PENDING = 20;
var PENDING_TTL_MS = 24 * 60 * 60 * 1000;
var ONLINE_MS = 3 * 60 * 1000;
var CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
var CODE_LENGTH = 4;
var PENDING_POLL_SECONDS = 8;
var DEVICE_ID_MIN = 12;

function nowMs() {
  return Date.now();
}

function defaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    pollSeconds: DEFAULT_POLL_SECONDS,
    reloadHour: DEFAULT_RELOAD_HOUR,
    "default": { type: "slides", url: "", delayms: DEFAULT_DELAY_MS },
    overrides: {},
    banner: "",
    bannerOverrides: {},
    library: [],
    screens: {}
  };
}

function normalizeState(raw) {
  var migrated = migrateLegacyState(raw);
  return normalizeStateV2(migrated);
}

/**
 * Turn saved tv1/tv2/tv3 data into screen records when upgrading
 * from the first version of the app. Brand-new installs stay empty
 * so the list only grows as real TVs check in.
 */
function migrateLegacyState(raw) {
  var src = raw && typeof raw === "object" ? raw : {};
  var already = src.schemaVersion >= 2 && src.screens && typeof src.screens === "object";
  var out, names, i, id, name, hasCustom, hasOverride, hasBanner, shouldKeep;
  var legacyIds = ["1", "2", "3"];
  if (already) return src;

  out = {};
  for (id in src) {
    if (src.hasOwnProperty(id)) out[id] = src[id];
  }
  out.schemaVersion = SCHEMA_VERSION;
  if (!out.screens || typeof out.screens !== "object") out.screens = {};

  names = src.names && typeof src.names === "object" ? src.names : {};
  for (i = 0; i < legacyIds.length; i++) {
    id = legacyIds[i];
    name = String(names[id] || names["tv" + id] || names["TV" + id] || "").trim();
    hasCustom = name && name !== ("TV " + id);
    hasOverride = !!(src.overrides && (src.overrides[id] || src.overrides["tv" + id] || src.overrides["TV" + id]));
    hasBanner = !!(src.bannerOverrides && (Object.prototype.hasOwnProperty.call(src.bannerOverrides, id) ||
      Object.prototype.hasOwnProperty.call(src.bannerOverrides, "tv" + id) ||
      Object.prototype.hasOwnProperty.call(src.bannerOverrides, "TV" + id)));
    shouldKeep = hasCustom || hasOverride || hasBanner;
    if (!shouldKeep) continue;
    if (!out.screens[id]) {
      out.screens[id] = {
        id: id,
        name: name || ("TV " + id),
        code: "",
        status: "active",
        createdAt: 0,
        lastSeen: 0,
        approvedAt: 0,
        userAgent: "",
        width: 0,
        height: 0,
        legacy: true
      };
    }
  }

  if (src.overrides) out.overrides = remapLegacyMap(src.overrides);
  if (src.bannerOverrides) out.bannerOverrides = remapLegacyMap(src.bannerOverrides);
  else if (src.banners) out.bannerOverrides = remapLegacyMap(src.banners);
  return out;
}

function remapLegacyMap(map) {
  var out = {};
  var key, id;
  if (!map || typeof map !== "object") return out;
  for (key in map) {
    if (!map.hasOwnProperty(key)) continue;
    id = legacyToScreenId(key) || normalizeScreenId(key);
    if (!id) continue;
    out[id] = map[key];
  }
  return out;
}

function legacyToScreenId(value) {
  var raw = String(value || "").toLowerCase().replace(/[\s_-]/g, "");
  if (raw.indexOf("tv") === 0) raw = raw.slice(2);
  if (raw === "1" || raw === "2" || raw === "3") return raw;
  return "";
}

function normalizeStateV2(raw) {
  var base = defaultState();
  var src = raw && typeof raw === "object" ? raw : {};
  var out = {
    schemaVersion: SCHEMA_VERSION,
    pollSeconds: toInt(src.pollSeconds, base.pollSeconds),
    reloadHour: toInt(src.reloadHour, base.reloadHour),
    "default": normalizeItem(src["default"] || src.default, true),
    overrides: {},
    banner: src.banner == null ? "" : String(src.banner),
    bannerOverrides: {},
    library: [],
    screens: {}
  };
  var i, item, lib;
  if (out.pollSeconds < 10) out.pollSeconds = 10;
  if (out.reloadHour < 0 || out.reloadHour > 23) out.reloadHour = DEFAULT_RELOAD_HOUR;

  out.screens = normalizeScreenMap(src.screens);
  out.overrides = normalizeOverrideMap(src.overrides);
  out.bannerOverrides = normalizeBannerMap(src.bannerOverrides || src.banners);

  lib = src.library;
  if (lib && lib.length) {
    for (i = 0; i < lib.length; i++) {
      item = normalizeLibraryItem(lib[i]);
      if (item) out.library.push(item);
    }
  }
  return out;
}

function normalizeScreenMap(map) {
  var out = {};
  var key, screen;
  if (!map || typeof map !== "object") return out;
  for (key in map) {
    if (!map.hasOwnProperty(key)) continue;
    screen = normalizeScreen(map[key], key);
    if (screen) out[screen.id] = screen;
  }
  return out;
}

function normalizeScreen(raw, fallbackId) {
  var id, status, name;
  if (!raw || typeof raw !== "object") return null;
  id = normalizeScreenId(raw.id || fallbackId);
  if (!id) return null;
  status = String(raw.status || "pending").toLowerCase();
  if (status !== "active" && status !== "pending") status = "pending";
  name = String(raw.name || "").trim();
  if (name.length > 40) name = name.slice(0, 40);
  return {
    id: id,
    name: name,
    code: normalizeCode(raw.code || ""),
    status: status,
    createdAt: toInt(raw.createdAt, 0),
    lastSeen: toInt(raw.lastSeen, 0),
    approvedAt: toInt(raw.approvedAt, 0),
    userAgent: String(raw.userAgent || "").slice(0, 180),
    width: toInt(raw.width, 0),
    height: toInt(raw.height, 0),
    legacy: !!raw.legacy
  };
}

function normalizeItem(item, allowEmpty) {
  if (!item || typeof item !== "object") {
    return allowEmpty ? { type: "slides", url: "", delayms: DEFAULT_DELAY_MS } : null;
  }
  var type = String(item.type || "").toLowerCase();
  var url = String(item.url || item.src || item.id || "").trim();
  var out;
  if (!type && !url) {
    return allowEmpty ? { type: "slides", url: "", delayms: DEFAULT_DELAY_MS } : null;
  }
  if (type !== "slides" && type !== "youtube" && type !== "video" && type !== "image" && type !== "playlist") {
    if (allowEmpty) return { type: "slides", url: url, delayms: DEFAULT_DELAY_MS };
    return null;
  }
  if (type === "playlist") {
    return normalizePlaylist(item, allowEmpty);
  }
  out = { type: type, url: url };
  if (type === "slides") {
    out.delayms = toInt(item.delayms || item.delayMs, DEFAULT_DELAY_MS);
    if (out.delayms < 1000) out.delayms = DEFAULT_DELAY_MS;
  }
  if (item.duration != null) out.duration = toInt(item.duration, 0);
  if (!url && !allowEmpty) return null;
  return out;
}

function normalizePlaylist(item, allowEmpty) {
  var items = item.items || item.playlist || [];
  var outItems = [];
  var i, child;
  for (i = 0; i < items.length; i++) {
    child = normalizeItem(items[i], false);
    if (child && child.type !== "playlist") {
      if (child.duration == null || child.duration < 1) child.duration = 15;
      outItems.push(child);
    }
  }
  if (!outItems.length) {
    return allowEmpty ? { type: "slides", url: "", delayms: DEFAULT_DELAY_MS } : null;
  }
  return { type: "playlist", items: outItems };
}

function normalizeLibraryItem(item) {
  var norm, name;
  if (!item || typeof item !== "object") return null;
  norm = normalizeItem(item, false);
  if (!norm) return null;
  name = String(item.name || "").trim();
  if (!name) return null;
  return {
    id: String(item.id || makeId()),
    name: name,
    type: norm.type,
    url: norm.url || "",
    delayms: norm.delayms,
    items: norm.items,
    duration: norm.duration
  };
}

function normalizeOverrideMap(map) {
  var out = {};
  var key, id, norm;
  if (!map || typeof map !== "object") return out;
  for (key in map) {
    if (!map.hasOwnProperty(key)) continue;
    id = legacyToScreenId(key) || normalizeScreenId(key);
    if (!id) continue;
    norm = normalizeItem(map[key], false);
    if (norm) out[id] = norm;
  }
  return out;
}

function normalizeBannerMap(map) {
  var out = {};
  var key, id;
  if (!map || typeof map !== "object") return out;
  for (key in map) {
    if (!map.hasOwnProperty(key)) continue;
    id = legacyToScreenId(key) || normalizeScreenId(key);
    if (!id) continue;
    out[id] = map[key] == null ? "" : String(map[key]);
  }
  return out;
}

function normalizeScreenId(value) {
  var raw = String(value || "").trim();
  if (!raw) return "";
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(raw)) return "";
  return raw;
}

function normalizeTvId(value) {
  return findScreenIdFromAlias(null, value) || normalizeScreenId(value) || legacyToScreenId(value);
}

function overrideKey(tvId) {
  return normalizeTvId(tvId);
}

function lookupOverride(map, tvId) {
  var id = normalizeTvId(tvId);
  if (!id || !map) return null;
  if (Object.prototype.hasOwnProperty.call(map, id)) return map[id];
  if (Object.prototype.hasOwnProperty.call(map, "tv" + id)) return map["tv" + id];
  return null;
}

function hasOwnKey(map, tvId) {
  var id = normalizeTvId(tvId);
  if (!id || !map) return false;
  return Object.prototype.hasOwnProperty.call(map, id) ||
    Object.prototype.hasOwnProperty.call(map, "tv" + id);
}

function findScreenIdFromAlias(state, alias) {
  var raw = String(alias || "").trim();
  var legacy, key, screen, name;
  if (!raw) return "";
  legacy = legacyToScreenId(raw);
  if (legacy) {
    if (!state || (state.screens && state.screens[legacy])) return legacy;
  }
  if (state && state.screens) {
    if (state.screens[raw]) return raw;
    name = raw.toLowerCase();
    for (key in state.screens) {
      if (!state.screens.hasOwnProperty(key)) continue;
      screen = state.screens[key];
      if (screen && String(screen.name || "").trim().toLowerCase() === name) return screen.id;
    }
  }
  return normalizeScreenId(raw);
}

function isValidNewDeviceId(id) {
  return /^[A-Za-z0-9_-]{12,64}$/.test(String(id || ""));
}

function normalizeCode(value) {
  var raw = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (raw.length < 4 || raw.length > 6) return "";
  return raw;
}

function looksLikeCode(value) {
  return !!normalizeCode(value);
}

/**
 * Player-facing JSON for a static config.json (or a whole-config fetch).
 * Active screens only; no pairing codes, no pending list.
 */
function buildPlayerConfig(state) {
  var src = normalizeState(state);
  var out = {
    pollSeconds: src.pollSeconds,
    reloadHour: src.reloadHour,
    names: namesFromScreens(src),
    "default": src["default"],
    overrides: src.overrides
  };
  if (src.banner) out.banner = src.banner;
  if (src.bannerOverrides && keysOf(src.bannerOverrides).length) {
    out.bannerOverrides = src.bannerOverrides;
  }
  return out;
}

function namesFromScreens(state) {
  var names = {};
  var id, screen;
  var screens = state.screens || {};
  for (id in screens) {
    if (!screens.hasOwnProperty(id)) continue;
    screen = screens[id];
    if (screen && screen.status === "active") {
      names[id] = screen.name || ("TV " + id);
    }
  }
  return names;
}

function resolveBanner(state, tvId) {
  var src = normalizeState(state);
  var id = findScreenIdFromAlias(src, tvId) || normalizeTvId(tvId);
  if (hasOwnKey(src.bannerOverrides, id)) {
    return String(lookupOverride(src.bannerOverrides, id) || "");
  }
  return src.banner || "";
}

function resolveContent(state, tvId) {
  var src = normalizeState(state);
  var id = findScreenIdFromAlias(src, tvId) || normalizeTvId(tvId);
  var found = lookupOverride(src.overrides, id);
  if (found) return found;
  return src["default"];
}

function expirePending(state, now) {
  var src = normalizeState(state);
  var id, screen, out;
  now = now || nowMs();
  out = src.screens;
  for (id in out) {
    if (!out.hasOwnProperty(id)) continue;
    screen = out[id];
    if (screen.status === "pending" && screen.createdAt && (now - screen.createdAt > PENDING_TTL_MS)) {
      delete out[id];
    }
  }
  return src;
}

function countPending(state) {
  var n = 0, id, screens = (state && state.screens) || {};
  for (id in screens) {
    if (screens.hasOwnProperty(id) && screens[id] && screens[id].status === "pending") n++;
  }
  return n;
}

function findPendingByCode(state, code) {
  var wanted = normalizeCode(code);
  var id, screen;
  if (!wanted) return null;
  for (id in state.screens) {
    if (!state.screens.hasOwnProperty(id)) continue;
    screen = state.screens[id];
    if (screen && screen.status === "pending" && screen.code === wanted) return screen;
  }
  return null;
}

function codeInUse(state, code, exceptId) {
  var wanted = normalizeCode(code);
  var id, screen;
  if (!wanted) return false;
  for (id in state.screens) {
    if (!state.screens.hasOwnProperty(id) || id === exceptId) continue;
    screen = state.screens[id];
    if (screen && screen.status === "pending" && screen.code === wanted) return true;
  }
  return false;
}

function makePairCode(state, preferred, exceptId) {
  var code = normalizeCode(preferred);
  var i, attempt;
  if (code && !codeInUse(state, code, exceptId)) return code;
  for (i = 0; i < 40; i++) {
    attempt = randomCode();
    if (!codeInUse(state, attempt, exceptId)) return attempt;
  }
  return randomCode();
}

function randomCode() {
  var s = "", i;
  for (i = 0; i < CODE_LENGTH; i++) {
    s += CODE_ALPHABET.charAt(Math.floor(Math.random() * CODE_ALPHABET.length));
  }
  return s;
}

/**
 * Public check-in. May create or refresh a pending screen, or update
 * lastSeen on an approved one. Never approves, renames, or changes content.
 */
function checkIn(state, params, now) {
  var src = expirePending(state, now);
  var deviceId, alias, screen, code, ua, width, height, existingId;
  now = now || nowMs();
  params = params || {};

  deviceId = String(params.deviceId || "").trim();
  alias = String(params.alias || params.tv || "").trim();
  existingId = findScreenIdFromAlias(src, deviceId) || (alias ? findScreenIdFromAlias(src, alias) : "");
  if (existingId) deviceId = existingId;

  ua = String(params.ua || params.userAgent || "").slice(0, 180);
  width = toInt(params.sw || params.w || params.width, 0);
  height = toInt(params.sh || params.h || params.height, 0);
  code = normalizeCode(params.code);

  if (!deviceId) {
    return { state: src, response: errorPayload("Missing device.") };
  }

  screen = src.screens[deviceId];

  if (screen && screen.status === "active") {
    screen.lastSeen = now;
    if (ua) screen.userAgent = ua;
    if (width) screen.width = width;
    if (height) screen.height = height;
    return { state: src, response: buildDevicePayload(src, screen) };
  }

  if (screen && screen.status === "pending") {
    screen.lastSeen = now;
    if (ua) screen.userAgent = ua;
    if (width) screen.width = width;
    if (height) screen.height = height;
    if (!screen.code) screen.code = makePairCode(src, code, deviceId);
    return { state: src, response: buildPendingPayload(src, screen) };
  }

  if (!isValidNewDeviceId(deviceId)) {
    return { state: src, response: errorPayload("Missing device.") };
  }

  if (countPending(src) >= MAX_PENDING) {
    return {
      state: src,
      response: errorPayload("Too many screens are waiting to be added. Try again in a little while.")
    };
  }

  screen = {
    id: deviceId,
    name: "",
    code: makePairCode(src, code, deviceId),
    status: "pending",
    createdAt: now,
    lastSeen: now,
    approvedAt: 0,
    userAgent: ua,
    width: width,
    height: height
  };
  src.screens[deviceId] = screen;
  return { state: src, response: buildPendingPayload(src, screen) };
}

function buildDevicePayload(state, screen) {
  return {
    ok: true,
    status: "active",
    assigned: true,
    deviceId: screen.id,
    name: screen.name || "TV",
    pollSeconds: state.pollSeconds,
    reloadHour: state.reloadHour,
    item: resolveContent(state, screen.id),
    "default": resolveContent(state, screen.id),
    banner: resolveBanner(state, screen.id)
  };
}

function buildPendingPayload(state, screen) {
  return {
    ok: true,
    status: "pending",
    assigned: false,
    deviceId: screen.id,
    name: "",
    code: screen.code,
    pollSeconds: PENDING_POLL_SECONDS,
    reloadHour: state.reloadHour
  };
}

function errorPayload(message) {
  return { ok: false, status: "error", assigned: false, error: message };
}

function approveScreen(state, code, name, now) {
  var src = expirePending(state, now);
  var screen, cleaned;
  now = now || nowMs();
  cleaned = String(name || "").trim();
  if (!cleaned) {
    return { ok: false, error: "Please type a name for this screen, like Front Hall.", state: src };
  }
  if (cleaned.length > 40) cleaned = cleaned.slice(0, 40);
  screen = findPendingByCode(src, code);
  if (!screen) {
    return { ok: false, error: "I couldn't find a new screen with that code. Check the TV and try again.", state: src };
  }
  screen.status = "active";
  screen.name = cleaned;
  screen.approvedAt = now;
  screen.lastSeen = screen.lastSeen || now;
  return { ok: true, state: src, screen: screen };
}

function renameScreen(state, screenId, name) {
  var src = normalizeState(state);
  var id = findScreenIdFromAlias(src, screenId);
  var cleaned = String(name || "").trim();
  var screen;
  if (!id || !src.screens[id]) {
    return { ok: false, error: "I don't recognize that TV.", state: src };
  }
  if (!cleaned) {
    return { ok: false, error: "Please type a name for this TV.", state: src };
  }
  if (cleaned.length > 40) cleaned = cleaned.slice(0, 40);
  screen = src.screens[id];
  if (screen.status !== "active") {
    return { ok: false, error: "Add this screen with its code before renaming it.", state: src };
  }
  screen.name = cleaned;
  return { ok: true, state: src, screen: screen };
}

function removeScreen(state, screenId) {
  var src = normalizeState(state);
  var id = findScreenIdFromAlias(src, screenId);
  if (!id || !src.screens[id]) {
    return { ok: false, error: "I don't recognize that TV.", state: src };
  }
  delete src.screens[id];
  if (src.overrides[id]) delete src.overrides[id];
  if (src.bannerOverrides[id]) delete src.bannerOverrides[id];
  return { ok: true, state: src };
}

function setScreenOverride(state, screenId, item) {
  var src = normalizeState(state);
  var id = findScreenIdFromAlias(src, screenId);
  if (!id || !src.screens[id] || src.screens[id].status !== "active") {
    return { ok: false, error: "I don't recognize that TV.", state: src };
  }
  src.overrides[id] = item;
  return { ok: true, state: src };
}

function clearScreenOverride(state, screenId) {
  var src = normalizeState(state);
  var id = findScreenIdFromAlias(src, screenId);
  if (!id || !src.screens[id]) {
    return { ok: false, error: "I don't recognize that TV.", state: src };
  }
  if (src.overrides[id]) delete src.overrides[id];
  return { ok: true, state: src };
}

function setScreenBanner(state, screenId, text, inherit) {
  var src = normalizeState(state);
  var id = findScreenIdFromAlias(src, screenId);
  var value;
  if (!id || !src.screens[id] || src.screens[id].status !== "active") {
    return { ok: false, error: "I don't recognize that TV.", state: src };
  }
  if (inherit) {
    delete src.bannerOverrides[id];
  } else {
    value = String(text || "");
    if (value.length > 280) value = value.slice(0, 280);
    src.bannerOverrides[id] = value;
  }
  return { ok: true, state: src };
}

function formatLastSeen(ts, now) {
  var delta, mins, hours, days;
  now = now || nowMs();
  ts = toInt(ts, 0);
  if (!ts) return { online: false, label: "Never seen" };
  delta = now - ts;
  if (delta < 0) delta = 0;
  if (delta <= ONLINE_MS) return { online: true, label: "Online" };
  mins = Math.round(delta / 60000);
  if (mins < 60) {
    return { online: false, label: "Offline · " + mins + " minute" + (mins === 1 ? "" : "s") + " ago" };
  }
  hours = Math.round(delta / 3600000);
  if (hours < 24) {
    return { online: false, label: "Offline · " + hours + " hour" + (hours === 1 ? "" : "s") + " ago" };
  }
  days = Math.round(delta / 86400000);
  if (days === 1) return { online: false, label: "Offline · yesterday" };
  return { online: false, label: "Offline · " + days + " days ago" };
}

function adminView(state, now, email) {
  var src = expirePending(state, now);
  var screens = [];
  var pending = [];
  var id, screen, seen, item, override;
  now = now || nowMs();
  for (id in src.screens) {
    if (!src.screens.hasOwnProperty(id)) continue;
    screen = src.screens[id];
    seen = formatLastSeen(screen.lastSeen, now);
    if (screen.status === "pending") {
      pending.push({
        id: screen.id,
        code: screen.code,
        lastSeen: screen.lastSeen,
        lastSeenLabel: seen.online ? "Seen just now" : seen.label,
        width: screen.width,
        height: screen.height,
        createdAt: screen.createdAt
      });
      continue;
    }
    if (screen.status !== "active") continue;
    override = lookupOverride(src.overrides, id);
    item = override || src["default"];
    screens.push({
      id: screen.id,
      name: screen.name || ("TV " + screen.id),
      status: "active",
      online: seen.online,
      lastSeen: screen.lastSeen,
      lastSeenLabel: seen.label,
      width: screen.width,
      height: screen.height,
      hasOverride: !!override,
      playing: itemLabel(item, src.library),
      playingSub: override
        ? "This TV only — the others still follow the shared item."
        : (item && item.url ? "Same as all TVs" : "Waiting screen"),
      bannerOwn: hasOwnKey(src.bannerOverrides, id),
      banner: hasOwnKey(src.bannerOverrides, id)
        ? String(lookupOverride(src.bannerOverrides, id) || "")
        : (src.banner || "")
    });
  }
  screens.sort(function (a, b) {
    return String(a.name).toLowerCase() < String(b.name).toLowerCase() ? -1
      : String(a.name).toLowerCase() > String(b.name).toLowerCase() ? 1 : 0;
  });
  pending.sort(function (a, b) { return (b.lastSeen || 0) - (a.lastSeen || 0); });
  return {
    ok: true,
    email: email || "",
    domain: ALLOWED_DOMAIN,
    "default": src["default"],
    banner: src.banner,
    library: src.library,
    pollSeconds: src.pollSeconds,
    reloadHour: src.reloadHour,
    screens: screens,
    pending: pending
  };
}

function itemLabel(item, library) {
  var i, type;
  if (!item || !item.type) return "Nothing yet";
  if (!item.url && item.type !== "playlist") return "Nothing yet";
  library = library || [];
  for (i = 0; i < library.length; i++) {
    if (library[i].url === item.url && library[i].type === item.type) return library[i].name;
  }
  type = item.type;
  if (type === "slides") return item.url ? "Google Slides" : "Nothing yet";
  if (type === "youtube") return "YouTube video";
  if (type === "video") return "Video file";
  if (type === "image") return "Photo or image";
  if (type === "playlist") return "A rotating playlist";
  return type;
}

function detectLink(raw) {
  var url = String(raw || "").trim();
  if (!url) {
    return { ok: false, error: "Please paste a link first." };
  }

  if (youtubeId(url)) {
    return { ok: true, type: "youtube", url: url, label: "YouTube video" };
  }

  if (/\/presentation\/d\/e\//i.test(url) || /^2PACX-/.test(url)) {
    return { ok: true, type: "slides", url: url, published: true, label: "Google Slides" };
  }

  if (/docs\.google\.com\/presentation/i.test(url) || /\/presentation\/d\//i.test(url)) {
    return {
      ok: false,
      type: "slides",
      unpublished: true,
      url: url,
      error: "This looks like the editing link, not the published one. In Google Slides, open File, then Share, then Publish to web. Click Publish, copy that new link, and paste it here. The TVs are not signed into Google, so they cannot open an unpublished deck."
    };
  }

  if (!/^https?:\/\//i.test(url)) {
    return { ok: false, error: "Please paste a full link that starts with https://" };
  }

  if (/\.(mp4|webm|ogv|ogg|mov)(\?|#|$)/i.test(url)) {
    return { ok: true, type: "video", url: url, label: "Video file" };
  }

  if (/\.(jpe?g|png|gif|svg|webp|bmp)(\?|#|$)/i.test(url)) {
    return { ok: true, type: "image", url: url, label: "Photo or image" };
  }

  return {
    ok: false,
    error: "I couldn't tell what this link is. It does not look like a published Google Slides deck, a YouTube video, or a direct photo or video file. If this is a Google Slides deck, publish it first: File > Share > Publish to web, then paste the link it gives you."
  };
}

function validateItem(item) {
  var detected, type, delayms, norm;
  if (!item || typeof item !== "object") {
    return { ok: false, error: "Please paste a link first." };
  }
  if (item.type === "playlist") {
    norm = normalizeItem(item, false);
    if (!norm) return { ok: false, error: "That playlist does not have anything the TVs can play." };
    return { ok: true, item: norm };
  }
  detected = detectLink(item.url || item.src || item.id || "");
  if (!detected.ok) return detected;
  type = item.type || detected.type;
  if (type !== detected.type) {
    type = detected.type;
  }
  norm = { type: type, url: detected.url };
  if (type === "slides") {
    delayms = toInt(item.delayms || item.delayMs, DEFAULT_DELAY_MS);
    if (delayms < 1000) delayms = DEFAULT_DELAY_MS;
    norm.delayms = delayms;
  }
  if (item.duration != null) norm.duration = toInt(item.duration, 0);
  return { ok: true, item: norm, label: detected.label };
}

function describeItem(item) {
  return itemLabel(item, []);
}

function libraryNameFor(state, item) {
  var lib, i, url;
  if (!item || !state) return "";
  url = String(item.url || "");
  lib = state.library || [];
  for (i = 0; i < lib.length; i++) {
    if (lib[i] && lib[i].url === url && lib[i].type === item.type) return lib[i].name;
  }
  return "";
}

function isAllowedEmail(email) {
  var value = String(email || "").trim().toLowerCase();
  var at, domain;
  if (!value || value.indexOf("@") < 0) return false;
  at = value.lastIndexOf("@");
  domain = value.slice(at + 1);
  return domain === ALLOWED_DOMAIN;
}

function youtubeId(input) {
  var raw = String(input || "").trim();
  var match;
  if (!raw) return "";
  if (/^[\w-]{11}$/.test(raw)) return raw;
  match = raw.match(/[?&]v=([\w-]{11})/);
  if (match) return match[1];
  match = raw.match(/youtu\.be\/([\w-]{11})/);
  if (match) return match[1];
  match = raw.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/);
  if (match) return match[1];
  match = raw.match(/youtube(?:-nocookie)?\.com\/shorts\/([\w-]{11})/);
  if (match) return match[1];
  match = raw.match(/youtube(?:-nocookie)?\.com\/live\/([\w-]{11})/);
  if (match) return match[1];
  return "";
}

function toInt(value, fallback) {
  var n = parseInt(value, 10);
  return isNaN(n) ? fallback : n;
}

function keysOf(obj) {
  var list = [];
  var key;
  if (!obj) return list;
  for (key in obj) {
    if (obj.hasOwnProperty(key)) list.push(key);
  }
  return list;
}

function makeId() {
  return "item-" + new Date().getTime().toString(36) + "-" + Math.floor(Math.random() * 1e6).toString(36);
}

function safeJsonParse(text, fallback) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return fallback;
  }
}

function sanitizeCallback(name) {
  var value = String(name || "");
  if (!/^[A-Za-z_$][\w.$]*$/.test(value)) return "";
  return value;
}
