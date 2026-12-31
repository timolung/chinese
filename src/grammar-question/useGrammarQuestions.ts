// Fetched once, on first use; null until then.

import url from "../../data/grammar-questions.json?url";
import { lazyJson } from "../breakdown-drilldown/lazyJson.ts";
import type { GrammarData } from "./pick.ts";

export const useGrammarQuestions = lazyJson<GrammarData>(url);
