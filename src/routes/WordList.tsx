// Route wrapper for the Home tile drilldown. Hydrates vocab +
// progress, selects the bucket, hands off to the presentational view.
// Renders outside the shared Layout so the nav bar is hidden.

import { useMemo } from "react";
import { Navigate, useParams } from "react-router-dom";
import { useVocab } from "../data/useVocab.ts";
import { useProgress } from "../data/useProgress.ts";
import { WordListView } from "../wordlist/WordListView.tsx";
import { isValidBucket, selectBucket } from "../wordlist/queries.ts";

export function WordList() {
  const { bucket } = useParams<{ bucket: string }>();
  const vocab = useVocab();
  const { data: progress } = useProgress();

  const items = useMemo(() => {
    if (!isValidBucket(bucket)) return [];
    return selectBucket(vocab, progress, bucket);
  }, [vocab, progress, bucket]);

  if (!isValidBucket(bucket)) return <Navigate to="/" replace />;

  return <WordListView bucket={bucket} items={items} progress={progress} />;
}
