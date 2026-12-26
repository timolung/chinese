// Draws frames of the reel with stage.html.

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { launch, serve } from "./browser.mjs";

export async function render({ clips, out, frames }) {
  mkdirSync(out, { recursive: true });
  const web = await serve({ "/clips/": clips, "/": import.meta.dirname });
  const chrome = await launch();
  try {
    const page = await chrome.open({ width: 1080, height: 1920, scale: 1 });
    await page.goto(`http://127.0.0.1:${web.port}/stage.html`);
    while (!(await page.run(() => !!window.reel))) await new Promise((r) => setTimeout(r, 100));
    await page.run(() => window.reel.ready);
    for (const f of frames) {
      await page.run((f) => window.reel.render(f), f);
      await page.shot(join(out, `${String(f).padStart(4, "0")}.jpg`), { quality: 95 });
    }
  } finally {
    chrome.close();
    web.close();
  }
}
