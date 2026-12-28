import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { readPhoto } from "./readPhoto.ts";

export function PhotoEditor({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const current = useRef<AbortController | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => current.current?.abort(), []);

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    current.current?.abort();
    const job = new AbortController();
    current.current = job;
    setReading(true);
    setError("");
    try {
      const result = await readPhoto(file, job.signal);
      if (job.signal.aborted) return;
      if (result.text) onChange(result.text);
      else if (result.error) setError(result.error);
    } catch {
      if (!job.signal.aborted) setError("Couldn’t read this photo. Check your connection and try again, or paste the text.");
    } finally {
      if (!job.signal.aborted) setReading(false);
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2 text-sm">
        <input hidden type="file" accept="image/*" capture="environment" ref={camera} onChange={selectPhoto} />
        <input hidden type="file" accept="image/*" ref={library} onChange={selectPhoto} />
        <button type="button" className="min-h-11 rounded-lg border border-accent-border bg-accent-bg text-accent-fg"
          onClick={() => camera.current?.click()}>Take photo</button>
        <button type="button" className="min-h-11 rounded-lg border border-border bg-surface"
          onClick={() => library.current?.click()}>Choose photo</button>
        <p className="col-span-2 text-text-muted">Your photo and text stay on this device.</p>
        {reading && <p role="status" className="col-span-2 text-accent-fg">Reading photo…</p>}
        {error && <p role="alert" className="col-span-2 text-warn">{error}</p>}
      </div>
      <label className="block text-sm text-text-muted">
        Edit or paste simplified Chinese text
        <textarea className="zh mt-2 block w-full rounded-lg border border-border bg-surface p-3 text-lg text-text"
          rows={4} value={text} placeholder="Paste Chinese text" onChange={(e) => {
            current.current?.abort();
            setReading(false);
            setError("");
            onChange(e.target.value);
          }} />
      </label>
    </>
  );
}
