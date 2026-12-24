/* @OnlyCurrentDoc */
// The shared leaderboard. Bound to a Google Sheet of its own, with one row per
// member in the `members` tab.
//
//   GET  <url>?action=version
//   GET  <url>?action=list      every member's { name, stats, updated_at }
//   POST <url>  body: { action: "refresh", url, password? }
//        `url` is a member's own backend. Their name and totals are read from
//        it, never from the body. So only whoever can write to a backend can
//        change its row, and its password is never sent here.
//        `password` is this leaderboard's own, needed only to add a backend
//        that isn't listed yet. The script property JOIN_PWD_HASH has its hash.
//   POST <url>  body: { action: "check_password", password }
//
// All responses are HTTP 200: { ok: true, data } or { ok: false, code }.
// See SETUP.md.

const SHEET_MEMBERS = "members";
const HEADERS = ["url", "name", "hidden", "stats", "updated_at"];
const VERSION = "leaderboard-2";

// These join without the password. Same as in src/login/profiles.ts.
const NO_PASSWORD = [
  "https://script.google.com/macros/s/AKfycbwxcVLu9WUfa188sy7zRaVOiIE_rGIeVOhMr66S6YxIytoxVK4klEsGcP2f6JXrIB3aQQ/exec",
  "https://script.google.com/macros/s/AKfycbzscCkkJqNlR6nfANPNBKOy9bCkapN4YnuTOYpgfS7Sy3yGQTmOdMiOYNGnEUu--Szh/exec",
  "https://script.google.com/macros/s/AKfycbyjguzc6zhO7wskCzWEQ_IThTa-1zq6DpM-KehuNmOzI3dqdOSmAZaane4XdlWh5GlW2A/exec",
];

const MAX_MEMBERS = 1000;
// Refreshes of one member; and, all together, lookups of backends not listed
// yet and tries of the password. So a flood can't use up the daily quota for
// web requests, and nobody can go through many passwords.
const MEMBER_LIMIT = { max: 5, seconds: 5 * 60 };
const UNLISTED_LIMIT = { max: 30, seconds: 60 * 60 };

const BACKEND_URL = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
const MAX_PROFILE_CHARS = 2000;
// Same rule as src/leaderboard/name.ts. English and Chinese only, so letters
// from other alphabets can't imitate a name.
const NAME = /^[A-Za-z0-9\p{Script=Han}][A-Za-z0-9\p{Script=Han} _-]{0,19}$/u;

// Run once from the editor. Running it again changes nothing.
function setup() {
  const book = SpreadsheetApp.getActive();
  if (book.getSheetByName(SHEET_MEMBERS)) return;
  const sheet = book.insertSheet(SHEET_MEMBERS);
  writeRow_(sheet, 1, HEADERS);
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || "";
  if (action === "version") return jsonOk_({ version: VERSION });
  if (action === "list") return jsonOk_(list_());
  return jsonErr_("unknown_action");
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return jsonErr_("bad_json");
  }
  const action = body && body.action;
  if (action === "refresh") return refresh_(body.url, body.password);
  if (action === "check_password") return checkPassword_(body.password);
  return jsonErr_("unknown_action");
}

function checkPassword_(password) {
  if (!allow_("unlisted", UNLISTED_LIMIT)) return jsonErr_("slow_down");
  return isPassword_(password) ? jsonOk_({}) : jsonErr_("wrong_password");
}

// Without the property, nobody new gets in.
function isPassword_(password) {
  const expected = PropertiesService.getScriptProperties().getProperty("JOIN_PWD_HASH");
  if (!expected || typeof password !== "string") return false;
  return sha256Hex_(password.trim()) === expected.trim().toLowerCase();
}

function sha256Hex_(s) {
  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    s,
    Utilities.Charset.UTF_8,
  );
  return bytes
    .map(function (b) {
      return ("0" + (b & 0xff).toString(16)).slice(-2);
    })
    .join("");
}

function list_() {
  return readMembers_()
    .filter(function (m) {
      return !m.hidden && m.name;
    })
    .map(function (m) {
      return { name: m.name, stats: cleanStats_(parse_(m.stats)), updated_at: m.updated_at };
    });
}

function refresh_(url, password) {
  if (typeof url !== "string" || !BACKEND_URL.test(url)) return jsonErr_("bad_url");
  const listed = find_(readMembers_(), url);
  if (listed && listed.hidden) return jsonOk_({ status: "hidden" });
  if (!(listed ? allow_(url, MEMBER_LIMIT) : allow_("unlisted", UNLISTED_LIMIT)))
    return jsonErr_("slow_down");
  if (!listed && !NO_PASSWORD.includes(url) && !isPassword_(password))
    return jsonErr_("wrong_password");

  // Before taking the lock, so a slow backend doesn't hold up everyone else.
  const got = fetchProfile_(url);
  if (got.code) return jsonErr_(got.code);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return jsonErr_("busy");
  try {
    return save_(url, got.profile);
  } finally {
    lock.releaseLock();
  }
}

// `profile` null = its owner has left, or never joined.
function save_(url, profile) {
  const sheet = membersSheet_();
  const members = readMembers_();
  const mine = find_(members, url);
  if (mine && mine.hidden) return jsonOk_({ status: "hidden" });
  if (!profile) {
    if (mine) sheet.deleteRow(mine.row);
    return jsonOk_({ status: "removed" });
  }
  const key = nameKey_(profile.name);
  const taken = members.some(function (m) {
    return m.url !== url && nameKey_(m.name) === key;
  });
  // The name goes with the answer, so a device with an old copy can tell.
  if (taken) return jsonErr_("name_taken", { name: profile.name });
  if (!mine && members.length >= MAX_MEMBERS) return jsonErr_("full");
  writeRow_(sheet, mine ? mine.row : sheet.getLastRow() + 1, [
    url,
    profile.name,
    "",
    JSON.stringify(profile.stats),
    new Date().toISOString(),
  ]);
  return jsonOk_({ status: "listed", name: profile.name });
}

// { profile } or { code }. Anything that may be a passing problem is
// "unreachable"; a row is only ever removed on a clear "no profile".
function fetchProfile_(url) {
  let text;
  try {
    const response = UrlFetchApp.fetch(url + "?action=profile", {
      muteHttpExceptions: true,
      timeoutSeconds: 20,
    });
    text = response.getContentText();
  } catch (err) {
    return { code: "unreachable" };
  }
  const body = parse_(text); // Google's error pages are HTML
  if (body.ok !== true)
    return { code: body.error === "unknown action" ? "old_backend" : "unreachable" };
  if (body.data === null) return { profile: null };
  if (text.length > MAX_PROFILE_CHARS || !body.data) return { code: "bad_profile" };
  const name = cleanName_(body.data.name);
  if (!NAME.test(name)) return { code: "bad_profile" };
  return { profile: { name: name, stats: cleanStats_(body.data.stats) } };
}

function cleanName_(name) {
  return typeof name === "string" ? name.normalize("NFKC").trim().replace(/\s+/g, " ") : "";
}

// Names that differ only in this way count as the same.
function nameKey_(name) {
  return cleanName_(name).toLowerCase().replace(/[ _-]/g, "");
}

// Only the totals we know, as whole numbers.
function cleanStats_(raw) {
  const from = raw && typeof raw === "object" ? raw : {};
  const stats = {};
  for (const field of ["streak", "longest", "sentences", "stories", "lessons", "perfect", "great"])
    stats[field] = count_(from[field]);
  stats.lastDay = /^\d{4}-\d{2}-\d{2}$/.test(from.lastDay) ? from.lastDay : "";
  stats.overall = part_(from.overall);
  stats.levels = {};
  for (let level = 1; level <= 7; level++) {
    const part = part_(from.levels && from.levels[level]);
    if (part.learned || part.timed[0] || part.lookalikes[0]) stats.levels[level] = part;
  }
  return stats;
}

function part_(raw) {
  const from = raw && typeof raw === "object" ? raw : {};
  return {
    learned: count_(from.learned),
    timed: record_(from.timed),
    lookalikes: record_(from.lookalikes),
  };
}

// [score, ms to reach it, best average ms]
function record_(raw) {
  return [0, 1, 2].map(function (i) {
    return count_(Array.isArray(raw) ? raw[i] : 0);
  });
}

function count_(n) {
  return typeof n === "number" && n > 0 && n <= 1e9 ? Math.round(n) : 0;
}

// Fewer than `max` in the last `seconds`? Counts this one if so.
function allow_(key, limit) {
  const cache = CacheService.getScriptCache();
  const now = Date.now();
  const recent = JSON.parse(cache.get(key) || "[]").filter(function (t) {
    return t > now - limit.seconds * 1000;
  });
  if (recent.length >= limit.max) return false;
  cache.put(key, JSON.stringify(recent.concat(now)), limit.seconds);
  return true;
}

function membersSheet_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_MEMBERS);
  if (!sheet) throw new Error("run setup() first");
  return sheet;
}

function readMembers_() {
  return membersSheet_()
    .getDataRange()
    .getValues()
    .map(function (r, i) {
      const hidden = String(r[2]).trim().toLowerCase();
      return {
        row: i + 1,
        url: String(r[0]),
        name: String(r[1]),
        hidden: hidden !== "" && hidden !== "false",
        stats: String(r[3]),
        updated_at: r[4] instanceof Date ? r[4].toISOString() : String(r[4]),
      };
    })
    .filter(function (m) {
      return m.row > 1 && m.url;
    });
}

function find_(members, url) {
  return members.find(function (m) {
    return m.url === url;
  });
}

// As plain text, or a name like 12-23 would turn into a date.
function writeRow_(sheet, row, values) {
  if (row > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
  sheet.getRange(row, 1, 1, values.length).setNumberFormat("@").setValues([values]);
}

function parse_(text) {
  try {
    return JSON.parse(text) || {};
  } catch (err) {
    return {};
  }
}

function jsonOk_(data) {
  return json_({ ok: true, data: data });
}

function jsonErr_(code, more) {
  return json_(Object.assign({ ok: false, code: code }, more));
}

function json_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
