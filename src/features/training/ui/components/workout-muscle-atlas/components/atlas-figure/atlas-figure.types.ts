import type { MuscleScore } from "../../workout-muscle-atlas.types";

export type AtlasFigureProps = {
  view: "front" | "back";
  scores: readonly MuscleScore[];
  onError: () => void;
};
