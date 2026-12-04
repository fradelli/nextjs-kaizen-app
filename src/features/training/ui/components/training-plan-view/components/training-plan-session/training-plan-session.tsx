import { Badge } from "@fradelli/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@fradelli/ui/card";
import { useTranslations } from "next-intl";

import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { TrainingPlanExercise } from "./components/training-plan-exercise/training-plan-exercise";
import { trainingPlanSessionStyles } from "./training-plan-session.styles";
import type { TrainingPlanSessionProps } from "./training-plan-session.types";

export function TrainingPlanSession({ session }: TrainingPlanSessionProps) {
  const t = useTranslations("training");
  const tPlans = useTranslations("plans");
  const titleId = `training-plan-session-${session.sessionId}`;
  const isWarmup = session.assignmentRole !== "main";

  return (
    <Card role="article" aria-labelledby={titleId}>
      <CardHeader>
        <div className={trainingPlanSessionStyles.heading}>
          <CardTitle asChild>
            <h2 id={titleId}>{formatTrainingDisplayText(session.name)}</h2>
          </CardTitle>
          {isWarmup ? <Badge variant="secondary">{t("warmup")}</Badge> : null}
        </div>
        <dl className={trainingPlanSessionStyles.metadata}>
          <div>
            <dt className={trainingPlanSessionStyles.screenReaderOnly}>{t("durationDetails")}</dt>
            <dd>{t("plannedMinutes", { minutes: session.targetDurationMinutes })}</dd>
          </div>
          {session.intensity ? (
            <div>
              <dt className={trainingPlanSessionStyles.screenReaderOnly}>{t("intensity")}</dt>
              <dd>{tPlans("intensityValue", { intensity: session.intensity })}</dd>
            </div>
          ) : null}
        </dl>
        {session.notes ? <p className={trainingPlanSessionStyles.notes}>{session.notes}</p> : null}
      </CardHeader>
      <CardContent>
        <ol className={trainingPlanSessionStyles.exercises} aria-label={tPlans("exercises")}>
          {session.exercises.map((exercise) => (
            <li key={exercise.prescriptionId}>
              <TrainingPlanExercise exercise={exercise} />
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
