// A headless Chrome driven over its debugging port. Node has all it takes, so
// nothing needs installing: only a Chrome, from CHROME or the usual places.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import { extname, join } from "node:path";

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  const shells = existsSync(cache)
    ? readdirSync(cache)
        .filter((d) => d.startsWith("chromium_headless_shell"))
        .map((d) => join(cache, d, "chrome-headless-shell-mac-arm64/chrome-headless-shell"))
    : [];
  const found = [...shells, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(existsSync);
  if (!found) throw new Error("No Chrome found. Set CHROME to its path.");
  return found;
}

export async function launch() {
  const proc = spawn(findChrome(), [
    "--headless", "--remote-debugging-port=0", "--hide-scrollbars", "--mute-audio",
    "--allow-file-access-from-files", "--force-color-profile=srgb",
    `--user-data-dir=${mkdtempSync(join(tmpdir(), "reel-"))}`, "about:blank",
  ]);
  const url = await new Promise((resolve) =>
    proc.stderr.on("data", (d) => /ws:\/\/\S+/.test(d) && resolve(/ws:\/\/\S+/.exec(d)[0])),
  );
  const socket = new WebSocket(url);
  await new Promise((resolve) => (socket.onopen = resolve));
  let last = 0;
  const waiting = new Map();
  const listeners = [];
  socket.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return listeners.forEach((fn) => fn(m));
    const { resolve, reject } = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.error) reject(new Error(m.error.message));
    else resolve(m.result);
  };
  const send = (method, params, sessionId) =>
    new Promise((resolve, reject) => {
      waiting.set(++last, { resolve, reject });
      socket.send(JSON.stringify({ id: last, method, params, sessionId }));
    });

  async function open({ width, height, scale, before = "" }) {
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
    const page = (method, params = {}) => send(method, params, sessionId);
    await page("Page.enable");
    await page("Runtime.enable");
    listeners.push((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === "Runtime.exceptionThrown")
        console.error("page error:", m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    });
    await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: true });
    if (before) await page("Page.addScriptToEvaluateOnNewDocument", { source: before });
    // Runs in the page. Arguments and result travel as JSON.
    const run = async (fn, ...args) => {
      const { result, exceptionDetails } = await page("Runtime.evaluate", {
        expression: `(${fn})(...${JSON.stringify(args)})`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };
    return {
      run,
      goto: (url) => page("Page.navigate", { url }),
      async shot(path, { quality = 92, clip } = {}) {
        const png = path.endsWith(".png");
        const { data } = await page("Page.captureScreenshot", {
          format: png ? "png" : "jpeg",
          ...(png ? {} : { quality }),
          ...(clip ? { clip: { ...clip, scale: 1 } } : {}),
        });
        writeFileSync(path, Buffer.from(data, "base64"));
      },
    };
  }
  return { open, close: () => proc.kill() };
}

const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
};

// Folders by the path they are served at, such as { "/chinese/": "dist" }.
export function serve(folders) {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const at = Object.keys(folders).find((p) => path.startsWith(p));
    let file = at && join(folders[at], path.slice(at.length));
    if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!file || !existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ port: server.address().port, close: () => server.close() })),
  );
}
