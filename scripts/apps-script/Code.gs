// Backend for the chinese learning site.
// Bound to a Google Sheet with two tabs: `enrichment` and `progress`.
//
// Public reads:
//   GET  <url>?action=enrichment
//   GET  <url>?action=progress
//
// Password-gated writes (password hashed server-side):
//   POST <url>  body: { action, password, data }
//     action: "enrichment" | "progress"
//     data:   single row object OR array of row objects (bulk upsert)
//
// Apps Script cannot set custom HTTP status codes — all responses are
// HTTP 200 and the body carries success or error. Check body.error.

const SHEET_ENRICHMENT = "enrichment";
const SHEET_PROGRESS = "progress";

const PROP_PASSWORD_HASH = "WRITE_PWD_HASH";
const PROP_FAIL_COUNT = "FAIL_COUNT";
const PROP_LOCKOUT_UNTIL = "LOCKOUT_UNTIL";
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILS = 5;

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || "";
  try {
    if (action === "enrichment") return jsonOk_(readSheet_(SHEET_ENRICHMENT));
    if (action === "progress") return jsonOk_(readSheet_(SHEET_PROGRESS));
    return jsonErr_("unknown action");
  } catch (err) {
    return jsonErr_(String(err && err.message ? err.message : err));
  }
}

function doPost(e) {
  let body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return jsonErr_("bad json");
  }

  const lockout = Number(
    PropertiesService.getScriptProperties().getProperty(PROP_LOCKOUT_UNTIL) || 0,
  );
  if (lockout > Date.now()) {
    return jsonErr_("locked out", "locked");
  }

  if (!checkPassword_(body.password)) {
    recordFail_();
    return jsonErr_("unauthorized", "unauthorized");
  }
  resetFails_();

  const action = (body.action || "").trim();
  // Serialize writes so overlapping POSTs don't drop appended rows
  // (two concurrent appends can both read the same lastRow and clobber).
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return jsonErr_("busy", "busy");
  }
  try {
    if (action === "enrichment") {
      const rows = Array.isArray(body.data) ? body.data : [body.data];
      upsertRows_(SHEET_ENRICHMENT, rows);
      return jsonOk_({ written: rows.length });
    }
    if (action === "progress") {
      const rows = Array.isArray(body.data) ? body.data : [body.data];
      upsertRows_(SHEET_PROGRESS, rows);
      return jsonOk_({ written: rows.length });
    }
    return jsonErr_("unknown action");
  } catch (err) {
    return jsonErr_(String(err && err.message ? err.message : err));
  } finally {
    lock.releaseLock();
  }
}

function checkPassword_(password) {
  if (!password) return false;
  const expected = PropertiesService.getScriptProperties().getProperty(
    PROP_PASSWORD_HASH,
  );
  if (!expected) return false;
  const actual = sha256Hex_(password);
  return constantTimeEquals_(actual, expected);
}

function recordFail_() {
  const props = PropertiesService.getScriptProperties();
  const count = Number(props.getProperty(PROP_FAIL_COUNT) || 0) + 1;
  if (count >= RATE_MAX_FAILS) {
    props.setProperty(PROP_LOCKOUT_UNTIL, String(Date.now() + RATE_WINDOW_MS));
    props.setProperty(PROP_FAIL_COUNT, "0");
  } else {
    props.setProperty(PROP_FAIL_COUNT, String(count));
  }
}

function resetFails_() {
  const props = PropertiesService.getScriptProperties();
  // Reading first means we only pay the write cost if there's actually
  // something to clear. Successful POSTs are the hot path.
  const stored = props.getProperties();
  if (stored[PROP_FAIL_COUNT] !== undefined) props.deleteProperty(PROP_FAIL_COUNT);
  if (stored[PROP_LOCKOUT_UNTIL] !== undefined) props.deleteProperty(PROP_LOCKOUT_UNTIL);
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
