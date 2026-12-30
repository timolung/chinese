// Runs an Apps Script file against fake Google services, for its tests.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// One tab: a grid of cells with the few Sheet methods the scripts use.
export function fakeSheet(grid) {
  let maxRows = 1000;
  return {
    grid,
    getDataRange: () => ({ getValues: () => grid.map((r) => [...r]) }),
    getLastRow: () => grid.length,
    getMaxRows: () => maxRows,
    insertRowAfter: () => void maxRows++,
    insertRowsAfter: (_row, count) => void (maxRows += count),
    deleteRow: (row) => void grid.splice(row - 1, 1),
    getRange(row, col, rows, cols) {
      if (row + rows - 1 > maxRows) throw new Error("outside the sheet");
      let asText = false;
      return {
        setNumberFormat(format) {
          asText = format === "@";
          return this;
        },
        setValues(values) {
          // Google throws when the shape doesn't match the range.
          if (values.length !== rows || values.some((r) => r.length !== cols))
            throw new Error("range and data size differ");
          values.forEach((r, i) => {
            grid[row - 1 + i] ??= Array(cols).fill("");
            r.forEach((v, j) => (grid[row - 1 + i][col - 1 + j] = asText ? v : asTyped(v)));
          });
        },
      };
    },
  };
}

// What Sheets makes of text typed into an ordinary cell.
function asTyped(v) {
  if (typeof v !== "string") return v;
  if (v.startsWith("=")) return "#FORMULA";
  return /^\d{1,2}-\d{1,2}$/.test(v) ? new Date(`2026-${v}`) : v;
}

// `sheets` by tab name. `fetch(url, params)` returns the text of the reply,
// or throws. `clock.now` can be moved to test limits.
export function runScript(
  path,
  { sheets, properties = {}, lockFree = true, fetch, clock = { now: Date.now() } },
) {
  const lock = { held: 0, released: 0 };
  const cache = new Map();
  const context = vm.createContext({
    SpreadsheetApp: {
      getActive: () => ({
        getSheetByName: (name) => sheets[name] ?? null,
        insertSheet: (name) => (sheets[name] = fakeSheet([])),
      }),
    },
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: (k) => properties[k] ?? null }),
    },
    LockService: {
      getScriptLock: () => ({
        tryLock: () => (lockFree ? (lock.held++, true) : false),
        releaseLock: () => void lock.released++,
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => cache.get(k) ?? null,
        put(k, v, seconds) {
          if (k.length > 250 || seconds > 21600) throw new Error("bad cache entry");
          cache.set(k, v);
        },
      }),
    },
    // Only for a script that may contact other sites.
    ...(fetch && {
      UrlFetchApp: {
        fetch: (url, params) => {
          const text = fetch(url, params);
          return { getContentText: () => text };
        },
      },
    }),
    Utilities: {
      DigestAlgorithm: { SHA_256: "sha256" },
      Charset: { UTF_8: "utf8" },
      // Apps Script returns signed bytes (-128..127).
      computeDigest: (_, s) => [...new Int8Array(createHash("sha256").update(s, "utf8").digest())],
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (text) => ({ text, setMimeType() { return this; } }),
    },
    clock,
  });
  vm.runInContext(readFileSync(path, "utf8"), context);
  vm.runInContext("Date.now = () => clock.now", context);
  const getText = (action) => context.doGet({ parameter: { action } }).text;
  const postRaw = (contents) => JSON.parse(context.doPost({ postData: { contents } }).text);
  return {
    context,
    lock,
    getText,
    get: (action) => JSON.parse(getText(action)),
    postRaw,
    post: (body) => postRaw(JSON.stringify(body)),
  };
}
