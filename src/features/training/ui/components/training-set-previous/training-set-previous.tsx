import { useTranslations } from "next-intl";

import {
  previousTrainingSet,
  requiredDirections,
} from "@/features/training/domain/training-set-execution.rules";
import type { TrainingSetPreviousProps } from "./training-set-previous.types";

/** What the person did in this set the last time, or a dash. */
export function TrainingSetPrevious({ exercise, kind, ordinal }: TrainingSetPreviousProps) {
  const t = useTranslations("training");
  const { dose } = exercise;
  const previous = previousTrainingSet(exercise.history ?? [], kind, ordinal)?.set;
  return (
    <p
      className="text-xs text-muted-foreground break-words"
      aria-label={previous ? undefined : t("noReference")}
    >
      {previous?.status === "completed"
        ? `${previous.loadKg ?? "—"} ${exercise.loadApplicable ? exercise.loadUnit : ""} × ${
            previous.leftValue !== null || previous.rightValue !== null
              ? `${previous.leftValue ?? "—"}/${previous.rightValue ?? "—"}`
              : dose.scope.includes("directions")
                ? requiredDirections(dose.scope)
                    .map((direction) => previous.directionValues?.[direction] ?? "—")
                    .join("/")
                : (previous.value ?? "—")
          }`
        : "—"}
    </p>
  );
}
