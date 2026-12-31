"use client";
import { initialTrainingExerciseDraft } from "@/features/training/ui/hooks/use-training-activity-draft/use-training-activity-draft.utils";
import { Card, CardHeader, CardTitle } from "@fradelli/ui/card";
import { createTrainingSetDrafts } from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.utils";
import { useTranslations } from "next-intl";

import { Switch } from "@fradelli/ui/switch";

import { TrainingExerciseComment } from "@/features/training/ui/components/training-exercise-comment/training-exercise-comment";
import { TrainingExerciseReference } from "@/features/training/ui/components/training-exercise-reference/training-exercise-reference";
import { trainingExerciseStyles } from "./training-exercise.styles";
import { trainingExerciseStatus, trainingExerciseStatusLabels } from "./training-exercise.utils";
import type { TrainingExerciseProps } from "./training-exercise.types";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { TrainingWarmupToggle } from "../../../training-warmup-toggle/training-warmup-toggle";
import { ExercisePriorityIndicator } from "./components/exercise-priority-indicator/exercise-priority-indicator";
import { TrainingCompletedExerciseCorrection } from "./components/training-completed-exercise-correction/training-completed-exercise-correction";
import { TrainingLocalExerciseEditor } from "./components/training-local-exercise-editor/training-local-exercise-editor";

export function TrainingExercise({
  exercise,
  previewSets = false,
  sessionId,
  role,
  civilDate,
  activityId,
  saveExerciseAction,
  executionDraft,
  onExecutionDraftChange,
}: TrainingExerciseProps) {
  const t = useTranslations("training");

  const local = Boolean(executionDraft && onExecutionDraftChange);
  const completed = local
    ? executionDraft!.completed
    : exercise.status === "completed" || exercise.status === "skipped";
  const sets = executionDraft?.sets ?? createTrainingSetDrafts(exercise);
  const { performed, status } = trainingExerciseStatus(exercise, sets, completed);
  const visualStatus = completed && role !== "main" ? "completed" : status;
  const stateLabel = trainingExerciseStatusLabels[visualStatus];
  return (
    <Card
      role="article"
      surface="solid"
      size="sm"
      aria-labelledby={`${exercise.prescriptionId}-title`}
    >
      <CardHeader
        className={`${trainingExerciseStyles.header} border-l-2 pl-3 ${trainingExerciseStyles.status[visualStatus]}`}
      >
        <div className={trainingExerciseStyles.heading}>
          <CardTitle asChild>
            <h3 id={`${exercise.prescriptionId}-title`}>
              {formatTrainingDisplayText(exercise.name)}
            </h3>
          </CardTitle>

          <dl className={trainingExerciseStyles.metadata}>
            {!completed ? (
              <>
                <div>
                  <dt className={trainingExerciseStyles.screenReaderOnly}>{t("prescribedSets")}</dt>
                  <dd>{t("setCount", { count: exercise.prescribedSets })}</dd>
                </div>
                <div>
                  <dt className={trainingExerciseStyles.screenReaderOnly}>{t("prescribedDose")}</dt>
                  <dd>{formatTrainingDisplayText(exercise.prescribedText)}</dd>
                </div>
                {exercise.restSeconds === null ? null : (
                  <div>
                    <dt className={trainingExerciseStyles.screenReaderOnly}>{t("rest")}</dt>
                    <dd>{t("restSeconds", { seconds: exercise.restSeconds })}</dd>
                  </div>
                )}
              </>
            ) : null}
            {exercise.priorityLevel ? (
              <div>
                <dt className={trainingExerciseStyles.screenReaderOnly}>{t("priority")}</dt>
                <dd>
                  <ExercisePriorityIndicator level={exercise.priorityLevel} />
                </dd>
              </div>
            ) : null}
          </dl>

          <p className="text-xs text-muted-foreground">
            {t(stateLabel)}
            {role === "main" ? ` · ${performed}/${sets.length}` : ""}
          </p>
          {exercise.blockLabel ? (
            <p className={trainingExerciseStyles.prescription}>
              {exercise.block?.mode === "alternating"
                ? t("block", {
                    ordinal: exercise.block.ordinal,
                    position: exercise.block.position === 1 ? "A" : "B",
                  })
                : exercise.blockLabel}
            </p>
          ) : null}
        </div>
        {local ? (
          <Switch
            className="shrink-0"
            checked={completed}
            onClick={() => onExecutionDraftChange?.({ ...executionDraft!, completed: !completed })}
            aria-label={completed ? t("reopenExercise") : t("completeExercise")}
          />
        ) : role === "preparation" && saveExerciseAction && civilDate && activityId && sessionId ? (
          <TrainingWarmupToggle
            civilDate={civilDate}
            activityId={activityId}
            sessionId={sessionId}
            exercise={exercise}
            action={saveExerciseAction}
          />
        ) : null}
      </CardHeader>

      {!completed ? (
        <div className="flex flex-wrap gap-2 text-xs">
          <TrainingExerciseReference exercise={exercise} />
          {local ? (
            <TrainingExerciseComment
              comment={executionDraft?.comment ?? ""}
              onSave={(comment) => onExecutionDraftChange?.({ ...executionDraft!, comment })}
            />
          ) : null}
        </div>
      ) : null}

      {local && !completed && role === "main" && executionDraft && onExecutionDraftChange ? (
        <TrainingLocalExerciseEditor
          exercise={exercise}
          draft={executionDraft}
          onChange={onExecutionDraftChange}
        />
      ) : previewSets && role === "main" && sessionId ? (
        <TrainingLocalExerciseEditor
          exercise={exercise}
          draft={initialTrainingExerciseDraft(sessionId, "main", exercise)}
        />
      ) : !local &&
        role === "main" &&
        saveExerciseAction &&
        civilDate &&
        activityId &&
        sessionId ? (
        <TrainingCompletedExerciseCorrection
          key={exercise.revision ?? "new"}
          civilDate={civilDate}
          activityId={activityId}
          sessionId={sessionId}
          exercise={exercise}
          action={saveExerciseAction}
        />
      ) : null}

      {exercise.comment && !saveExerciseAction ? (
        <p className={trainingExerciseStyles.notes}>
          {t("commentText", { comment: exercise.comment })}
        </p>
      ) : null}
    </Card>
  );
}
