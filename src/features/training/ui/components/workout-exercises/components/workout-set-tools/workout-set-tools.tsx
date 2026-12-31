"use client";

import { Button } from "@fradelli/ui/button";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { workoutExercisesStyles as styles } from "../../workout-exercises.styles";
import type { WorkoutSetToolsProps } from "./workout-set-tools.types";

/** The row of a set, with its removal at the end while it is edited. */
export function WorkoutSetTools({ name, children, onRemove }: WorkoutSetToolsProps) {
  const t = useTranslations("programEditor");
  return (
    <div className={onRemove ? styles.editingRow : undefined}>
      {children}
      {onRemove ? (
        <div className={styles.removal}>
          <Button
            type="button"
            variant="ghost"
            tone="danger"
            size="icon"
            aria-label={t("removeSet", { name })}
            onClick={onRemove}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
