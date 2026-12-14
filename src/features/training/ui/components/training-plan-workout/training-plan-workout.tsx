import { Badge } from "@fradelli/ui/badge";
import { Card, CardContent } from "@fradelli/ui/card";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { TrainingWorkoutStart } from "@/features/training/ui/components/training-workout-start/training-workout-start";
import { resolveTrainingWorkoutWarmups } from "@/features/training/ui/components/training-workout-start/training-workout-start.utils";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { TrainingPlanExercise } from "./components/training-plan-exercise/training-plan-exercise";
import { trainingPlanWorkoutStyles } from "./training-plan-workout.styles";
import type { TrainingPlanWorkoutProps } from "./training-plan-workout.types";

export function TrainingPlanWorkout({
  plan,
  session,
  scheduledStart,
  startAction,
}: TrainingPlanWorkoutProps) {
  const t = useTranslations("training");
  const tPlans = useTranslations("plans");
  const isWarmup = session.assignmentRole !== "main";
  const warmups = plan.active && !isWarmup ? resolveTrainingWorkoutWarmups(plan, session) : null;

  return (
    <section
      className={trainingPlanWorkoutStyles.root}
      aria-labelledby="training-plan-workout-title"
    >
      <header className={trainingPlanWorkoutStyles.header}>
        <Link
          href={`/plans/${encodeURIComponent(plan.id)}`}
          className={trainingPlanWorkoutStyles.back}
        >
          <ArrowLeft size={14} aria-hidden />
          {tPlans("backToPlan")}
        </Link>
        <div className={trainingPlanWorkoutStyles.heading}>
          <h1 id="training-plan-workout-title" className={trainingPlanWorkoutStyles.title}>
            {formatTrainingDisplayText(session.name)}
          </h1>
          {isWarmup ? <Badge variant="secondary">{t("warmup")}</Badge> : null}
        </div>
        <p className={trainingPlanWorkoutStyles.metadata}>
          {plan.name ?? tPlans("unnamedPlan")} · {tPlans("version", { version: plan.version })} ·{" "}
          {t("plannedMinutes", { minutes: session.targetDurationMinutes })}
          {session.intensity
            ? ` · ${tPlans("intensityValue", { intensity: session.intensity })}`
            : null}
        </p>
        {session.notes ? <p className={trainingPlanWorkoutStyles.notes}>{session.notes}</p> : null}
        {warmups ? (
          <div className={trainingPlanWorkoutStyles.actions}>
            <TrainingWorkoutStart
              sessionId={session.sessionId}
              sessionName={session.name}
              scheduledStart={scheduledStart}
              warmups={warmups.warmups}
              suggestedWarmupId={warmups.suggestedWarmupId}
              action={startAction}
            />
          </div>
        ) : null}
      </header>
      <Card>
        <CardContent>
          <ol className={trainingPlanWorkoutStyles.exercises} aria-label={tPlans("exercises")}>
            {session.exercises.map((exercise) => (
              <li key={exercise.prescriptionId}>
                <TrainingPlanExercise exercise={exercise} />
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </section>
  );
}
