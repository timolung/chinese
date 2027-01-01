import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App.tsx";
import { prefetchCorpusOnIdle } from "./sentences/corpusStore.ts";
import { prefetchExamples } from "./ui/exampleSentences.ts";
import { startTapFeedback } from "./tap/press.ts";
import { startTheme } from "./theme/theme.ts";

startTheme();
startTapFeedback();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

prefetchExamples();
prefetchCorpusOnIdle();
