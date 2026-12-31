"use client";

import { useTranslations } from "next-intl";

import { EditableText } from "@/components/shared/editable-text/editable-text";
import { trainingPlanNameMaxLength } from "@/features/training/application/manage-training-plans";
import { workoutScreenStyles } from "@/features/training/ui/components/workout-screen/workout-screen.styles";
import type { WorkoutTitleProps } from "./workout-title.types";

/** The name of the workout at the top of its screen, with the pencil that changes it. */
export function WorkoutTitle({ id, name, onRename, initiallyEditing }: WorkoutTitleProps) {
  const t = useTranslations("programEditor");
  const untitled = t("untitledWorkout");
  const heading = (value: string | null) => (
    <h1 id={id} className={workoutScreenStyles.title}>
      {value || untitled}
    </h1>
  );
  if (!onRename) return heading(name);
  return (
    <EditableText
      initiallyEditing={initiallyEditing}
      value={name || null}
      onSave={async (value) => (value ? onRename(value) : t("nameRequired"))}
      label={t("workoutName")}
      editLabel={(value) => t("renameItem", { name: value ?? untitled })}
      placeholder={untitled}
      maxLength={trainingPlanNameMaxLength}
      textClassName={workoutScreenStyles.title}
    >
      {heading}
    </EditableText>
  );
}
