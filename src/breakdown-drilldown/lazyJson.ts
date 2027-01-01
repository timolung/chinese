// A hook for a static JSON file that is fetched once, on first use.
// Returns null until it has loaded. `.load()` fetches it ahead of time.

import { useEffect, useState } from "react";

export function lazyJson<T>(url: string): (() => T | null) & { load: () => Promise<T> } {
  let ready: T | null = null;
  let loading: Promise<T> | null = null;

  function load(): Promise<T> {
    loading ??= fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`${url} fetch failed: ${r.status}`);
        return r.json() as Promise<T>;
      })
      .then((data) => (ready = data))
      .catch((e) => {
        loading = null;
        throw e;
      });
    return loading;
  }

  function useLazyJson() {
    const [data, setData] = useState(ready);
    useEffect(() => {
      if (!data) load().then(setData, () => {});
    }, [data]);
    return data;
  }
  return Object.assign(useLazyJson, { load });
}
