// The component for each type of exercise.

import { FillIn } from "./FillIn.tsx";
import { Listen } from "./Listen.tsx";
import { Read } from "./Read.tsx";
import { Translate } from "./Translate.tsx";
import type { ExerciseType } from "./types.ts";
import { WordOrder } from "./WordOrder.tsx";

export const EXERCISE = { fill: FillIn, order: WordOrder, listen: Listen, translate: Translate, read: Read };

// Shows (and plays) its own answer tile, so the shell shouldn't add one.
export const showsOwnAnswer = (type: ExerciseType) => type === "translate" || type === "read";
