import { Badge } from "@fradelli/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@fradelli/ui/card";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { TrainingWorkoutStart } from "@/features/training/ui/components/training-workout-start/training-workout-start";
import { resolveTrainingWorkoutWarmups } from "@/features/training/ui/components/training-workout-start/training-workout-start.utils";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { trainingPlanSessionCardStyles } from "./training-plan-session-card.styles";
import type { TrainingPlanSessionCardProps } from "./training-plan-session-card.types";

export function TrainingPlanSessionCard({
  plan,
  session,
  scheduledStart,
  startAction,
}: TrainingPlanSessionCardProps) {
  const t = useTranslations("training");
  const tPlans = useTranslations("plans");
  const titleId = `training-plan-session-${session.sessionId}`;
  const isWarmup = session.assignmentRole !== "main";
  const startable = plan.active && !isWarmup;
  const warmups = startable ? resolveTrainingWorkoutWarmups(plan, session) : null;

  return (
    <Card role="article" aria-labelledby={titleId} className={trainingPlanSessionCardStyles.root}>
      <CardHeader>
        <Link
          href={`/plans/${encodeURIComponent(plan.id)}/${encodeURIComponent(session.sessionId)}`}
          className={trainingPlanSessionCardStyles.link}
        >
          <span className={trainingPlanSessionCardStyles.heading}>
            <CardTitle asChild>
              <h2 id={titleId}>{formatTrainingDisplayText(session.name)}</h2>
            </CardTitle>
            {isWarmup ? <Badge variant="secondary">{t("warmup")}</Badge> : null}
          </span>
          <span className={trainingPlanSessionCardStyles.metadata}>
            {t("plannedMinutes", { minutes: session.targetDurationMinutes })}
            {session.intensity
              ? ` · ${tPlans("intensityValue", { intensity: session.intensity })}`
              : null}
          </span>
        </Link>
        {session.notes ? (
          <p className={trainingPlanSessionCardStyles.notes}>{session.notes}</p>
        ) : null}
      </CardHeader>
      <CardContent>
        <ol className={trainingPlanSessionCardStyles.exercises} aria-label={tPlans("exercises")}>
          {session.exercises.map((exercise) => (
            <li key={exercise.prescriptionId}>
              {formatTrainingDisplayText(exercise.name)}{" "}
              <span className={trainingPlanSessionCardStyles.dose}>
                · {t("setCount", { count: exercise.prescribedSets })} ·{" "}
                {formatTrainingDisplayText(exercise.prescribedText)}
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
      {warmups ? (
        <CardFooter className={trainingPlanSessionCardStyles.footer}>
          <TrainingWorkoutStart
            sessionId={session.sessionId}
            sessionName={session.name}
            scheduledStart={scheduledStart}
            warmups={warmups.warmups}
            suggestedWarmupId={warmups.suggestedWarmupId}
            action={startAction}
          />
        </CardFooter>
      ) : null}
    </Card>
  );
}
