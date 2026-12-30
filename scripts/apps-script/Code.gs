/* @OnlyCurrentDoc */ 
// Backend for the chinese learning site.
// Bound to a Google Sheet with a `progress` tab. (Enrichment lives in
// the repo as data/enrichment.json.)
//
// Password-gated POSTs (password hashed server-side):
//   POST <url>  body: { action, password, data? }
//     action: "auth"      check the password only
//             "read"      all progress rows keyed by id
//             "progress"  upsert; data = row object OR array of rows
//
// Without a password:
//   GET <url>?action=version
//   GET <url>?action=profile   what the owner shows on the leaderboard,
//                              { name, stats }, or null if they haven't joined
//
// The leaderboard reads the profile from here. This script never contacts it,
// so it needs access to nothing but this sheet.
//
// An unset WRITE_PWD_HASH rejects every POST.
//
// Apps Script cannot set custom HTTP status codes — all responses are HTTP 200 and
// the body carries success or error. Check body.error / body.code.

const SHEET_PROGRESS = "progress";

const PROP_PASSWORD_HASH = "WRITE_PWD_HASH";
// Bump when the protocol changes; GET ?action=version shows what's live.
const VERSION = "longer-sheet-6";

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || "";
  if (action === "version") return jsonOk_({ version: VERSION });
  if (action === "profile") {
    try {
      return jsonOk_(publicProfile_());
    } catch (err) {
      return jsonErr_(String(err && err.message ? err.message : err));
    }
  }
  return jsonErr_("unknown action");
}

// Anyone can ask for this, so it returns these two fields and nothing else.
function publicProfile_() {
  const rows = readSheet_(SHEET_PROGRESS);
  const name = rowData_(rows["profile:name"]).name;
  if (typeof name !== "string" || !name) return null;
  return { name: name, stats: rowData_(rows["profile:stats"]) };
}

function rowData_(row) {
  try {
    return JSON.parse((row && row.data) || "{}") || {};
  } catch (err) {
    return {};
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return jsonErr_("bad json");
  }

  // No lockout: Apps Script can't see client IPs, so any lockout is
  // global and lets anyone lock the owner out. Brute force is handled
  // by using a long random password.
  if (!checkPassword_(body.password)) {
    return jsonErr_("unauthorized", "unauthorized");
  }

  const action = String(body.action || "").trim();
  if (action === "auth") return jsonOk_({});
  if (action === "read") {
    try {
      return jsonOk_(readSheet_(SHEET_PROGRESS));
    } catch (err) {
      return jsonErr_(String(err && err.message ? err.message : err));
    }
  }
  if (action !== "progress") return jsonErr_("unknown action");

  // Serialize writes so overlapping POSTs don't drop appended rows
  // (two concurrent appends can both read the same lastRow and clobber).
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return jsonErr_("busy", "busy");
  }
  try {
    const rows = Array.isArray(body.data) ? body.data : [body.data];
    upsertRows_(SHEET_PROGRESS, rows);
    return jsonOk_({ written: rows.length });
  } catch (err) {
    return jsonErr_(String(err && err.message ? err.message : err));
  } finally {
    lock.releaseLock();
  }
}

function checkPassword_(password) {
  if (typeof password !== "string" || !password) return false;
  const expected = PropertiesService.getScriptProperties().getProperty(
    PROP_PASSWORD_HASH,
  );
  if (!expected) return false;
  // Tolerate stray whitespace/case from pasting into Script Properties.
  const want = expected.trim().toLowerCase();
  const actual = sha256Hex_(password);
  return constantTimeEquals_(actual, want);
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

function constantTimeEquals_(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

function readSheet_(name) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sheet) throw new Error("missing sheet: " + name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return {};
  const headers = values[0];
  const idIdx = headers.indexOf("id");
  if (idIdx === -1) throw new Error(name + " sheet missing id column");
  const out = {};
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const id = row[idIdx];
    if (!id) continue;
    const obj = {};
    for (let j = 0; j < headers.length; j++) obj[headers[j]] = row[j];
    out[id] = obj;
  }
  return out;
}

function upsertRows_(name, rows) {
  const sheet = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sheet) throw new Error("missing sheet: " + name);
  const values = sheet.getDataRange().getValues();
  if (values.length < 1) throw new Error(name + " sheet has no header row");
  const headers = values[0];
  const idIdx = headers.indexOf("id");
  if (idIdx === -1) throw new Error(name + " sheet missing id column");
  const updatedAtIdx = headers.indexOf("updated_at");

  const idToRow = {};
  for (let i = 1; i < values.length; i++) {
    const id = values[i][idIdx];
    if (id) idToRow[id] = i + 1;
  }

  const now = new Date().toISOString();
  const appends = [];
  for (const row of rows) {
    if (!row || !row.id) continue;
    if (updatedAtIdx !== -1 && !row.updated_at) {
      row.updated_at = now;
    }
    // If the sheet already has a row with a strictly newer updated_at,
    // this incoming write is stale (slower device finally flushed after
    // a faster write landed). Skip it to preserve the newer state.
    if (idToRow[row.id] && updatedAtIdx !== -1 && row.updated_at) {
      const existingUpdatedAt =
        values[idToRow[row.id] - 1][updatedAtIdx];
      if (
        existingUpdatedAt &&
        new Date(existingUpdatedAt).getTime() > new Date(row.updated_at).getTime()
      ) {
        continue;
      }
    }
    const outRow = headers.map(function (h) {
      if (row[h] !== undefined) return row[h];
      if (idToRow[row.id])
        return values[idToRow[row.id] - 1][headers.indexOf(h)];
      return "";
    });
    if (idToRow[row.id]) {
      sheet
        .getRange(idToRow[row.id], 1, 1, headers.length)
        .setValues([outRow]);
    } else {
      appends.push(outRow);
    }
  }
  if (appends.length > 0) {
    // A new sheet has 1,000 rows. In case Google doesn't add more by itself.
    const missing = sheet.getLastRow() + appends.length - sheet.getMaxRows();
    if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
    sheet
      .getRange(sheet.getLastRow() + 1, 1, appends.length, headers.length)
      .setValues(appends);
  }
}

function jsonOk_(data) {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, data: data }),
  ).setMimeType(ContentService.MimeType.JSON);
}

function jsonErr_(message, code) {
  const body = { ok: false, error: message };
  if (code) body.code = code;
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
