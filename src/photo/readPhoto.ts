export function normalizePhotoText(text: string) {
  return text.split(/\r\n?|\n/).map((line) =>
    line.trim().replace(/(\p{Script=Han})\s+(?=\p{Script=Han})/gu, "$1")
  ).join("\n").trim();
}

async function resizePhoto(file: File) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  const canvas = document.createElement("canvas");
  try {
    // Browser decoding applies the photo's display orientation, including on iOS.
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Image conversion failed")));
    });
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = canvas.height = 0;
  }
}

export async function readPhoto(file: File, signal: AbortSignal) {
  const image = await resizePhoto(file).catch(() => null);
  if (!image) return { error: "Couldn’t open this photo. Try a JPEG or PNG, or paste the text." };
  signal.throwIfAborted();

  const { default: tesseract } = await import("tesseract.js");
  signal.throwIfAborted();
  const assets = `${import.meta.env.BASE_URL}ocr`;
  // v7 reports language loading failures only through errorHandler.
  const worker = await new Promise<Tesseract.Worker>((resolve, reject) => {
    tesseract.createWorker("chi_sim", tesseract.OEM.LSTM_ONLY, {
      workerPath: `${assets}/worker.min.js`,
      workerBlobURL: false,
      corePath: assets,
      langPath: assets,
      errorHandler: reject,
    }).then(resolve, reject);
  });
  const stop = () => { void worker.terminate(); };
  signal.addEventListener("abort", stop, { once: true });
  try {
    signal.throwIfAborted();
    const { data } = await worker.recognize(image);
    const text = normalizePhotoText(data.text);
    if (!/\p{Script=Han}/u.test(text)) {
      return { error: "No Chinese text found. Try a closer photo in good light, or paste the text." };
    }
    return { text };
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
