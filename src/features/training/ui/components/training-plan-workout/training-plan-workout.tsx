"use client";

import { Badge } from "@fradelli/ui/badge";
import { Button } from "@fradelli/ui/button";
import { Collapsible, CollapsibleContent } from "@fradelli/ui/collapsible";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { BackButton } from "@/components/shared/back-button/back-button";
import type { TrainingDaySessionDto } from "@/features/training/application/training-dto";
import { WorkoutTotals } from "@/features/training/ui/components/training-day-page/components/training-activity-card/components/workout-totals/workout-totals";
import { TrainingExercise } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/training-exercise";
import { TrainingDuration } from "@/features/training/ui/components/training-duration/training-duration";
import { TrainingWorkoutStart } from "@/features/training/ui/components/training-workout-start/training-workout-start";
import { resolveTrainingWorkoutWarmups } from "@/features/training/ui/components/training-workout-start/training-workout-start.utils";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { TRAINING_PAGE_HREF } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import { trainingPlanWorkoutStyles } from "./training-plan-workout.styles";
import type { TrainingPlanWorkoutProps } from "./training-plan-workout.types";

/**
 * The workout screen before the workout starts: the same exercises and set tables, read only.
 * Starting opens the workout screen of today's activity, where sets can be recorded.
 */
export function TrainingPlanWorkout({
  workout: { plan, workout, warmup },
  scheduledStart,
  startAction,
  origin = "plan",
}: TrainingPlanWorkoutProps) {
  const t = useTranslations("training");
  const tPlans = useTranslations("plans");
  const [warmupOpen, setWarmupOpen] = useState(false);
  const main = workout.role === "main";
  const session = plan.sessions.find((candidate) => candidate.sessionId === workout.sessionId);
  const startOptions =
    plan.active && main && session ? resolveTrainingWorkoutWarmups(plan, session) : null;
  const back =
    origin === "training"
      ? { href: TRAINING_PAGE_HREF, label: tPlans("backToTraining") }
      : { href: `/programs/${encodeURIComponent(plan.id)}`, label: tPlans("backToPlan") };

  function renderSession(item: TrainingDaySessionDto) {
    return (
      <section className={trainingPlanWorkoutStyles.session}>
        <div className={trainingPlanWorkoutStyles.sessionHeader}>
          <div>
            <h2 className={trainingPlanWorkoutStyles.sessionTitle}>
              {formatTrainingDisplayText(item.name)}
            </h2>
            <p className={trainingPlanWorkoutStyles.sessionMetadata}>
              {item.targetDurationMinutes} {t("minutes")}
            </p>
          </div>
          <Badge variant={item.role === "main" ? "secondary" : "info"}>
            {item.role === "main" ? t("training") : t("preparation")}
          </Badge>
        </div>
        <div className={trainingPlanWorkoutStyles.exercises}>
          {item.exercises.map((exercise) => (
            <TrainingExercise
              key={exercise.prescriptionId}
              exercise={exercise}
              sessionId={item.sessionId}
              role={item.role}
              previewSets
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <article className={trainingPlanWorkoutStyles.root} aria-label={workout.name}>
      <header className={trainingPlanWorkoutStyles.header}>
        <div className={trainingPlanWorkoutStyles.top}>
          <BackButton {...back} />
          <div className={trainingPlanWorkoutStyles.tools}>
            {warmup ? (
              <Button
                type="button"
                tone="warm"
                aria-expanded={warmupOpen}
                onClick={() => setWarmupOpen(!warmupOpen)}
              >
                {t("warmup")}
              </Button>
            ) : null}
            {startOptions ? (
              <TrainingWorkoutStart
                sessionId={workout.sessionId}
                sessionName={workout.name}
                scheduledStart={scheduledStart}
                warmups={startOptions.warmups}
                suggestedWarmupId={startOptions.suggestedWarmupId}
                action={startAction}
              />
            ) : null}
          </div>
        </div>
        {main ? (
          <div className={trainingPlanWorkoutStyles.totals}>
            <TrainingDuration seconds={0} label={t("activeTime")} />
            <WorkoutTotals exercises={workout.exercises} draft={null} />
          </div>
        ) : null}
        <p className={trainingPlanWorkoutStyles.notice}>
          {startOptions
            ? tPlans("readOnlyUntilStart")
            : main
              ? tPlans("startOnlyActivePlan")
              : tPlans("warmupStartsWithWorkout")}
        </p>
      </header>
      <div className={trainingPlanWorkoutStyles.body}>
        {warmup ? (
          <Collapsible open={warmupOpen} onOpenChange={setWarmupOpen}>
            <CollapsibleContent className="pt-3">{renderSession(warmup)}</CollapsibleContent>
          </Collapsible>
        ) : null}
        {renderSession(workout)}
      </div>
    </article>
  );
}
