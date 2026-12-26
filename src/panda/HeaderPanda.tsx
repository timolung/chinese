import { useMood } from "./mood.ts";
import { Panda } from "./Panda.tsx";
import { usePose } from "./usePose.ts";

export function HeaderPanda() {
  return <Panda pose={usePose(useMood())} />;
}
