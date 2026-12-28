import { copyFile, mkdir } from "node:fs/promises";
import { basename } from "node:path";

await mkdir("public/ocr", { recursive: true });
// v7 selects one of three LSTM cores at runtime. Each includes its WASM.
for (const asset of [
  "tesseract.js/LICENSE.md",
  "tesseract.js/dist/worker.min.js",
  "tesseract.js/dist/worker.min.js.LICENSE.txt",
  "tesseract.js-core/LICENSE",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "@tesseract.js-data/chi_sim/4.0.0_best_int/chi_sim.traineddata.gz",
]) {
  await copyFile(`node_modules/${asset}`, `public/ocr/${basename(asset)}`);
}
