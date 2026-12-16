import { Button } from "@fradelli/ui/button";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";

import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { PageState } from "@/components/shared/page-state/page-state";
import { SectionHeader } from "@/components/shared/section-header/section-header";
import { TrainingPlanHeader } from "./components/training-plan-header/training-plan-header";
import { TrainingPlanWorkoutCard } from "./components/training-plan-workout-card/training-plan-workout-card";
import { trainingPlanViewStyles } from "./training-plan-view.styles";
import type { TrainingPlanViewProps } from "./training-plan-view.types";

/** The plan and its workouts; each workout opens its own page, where it can be started. */
export function TrainingPlanView({ plan, actions }: TrainingPlanViewProps) {
  const t = useTranslations("plans");
  const mainWorkouts = plan.sessions.filter((session) => session.assignmentRole === "main");
  const warmups = plan.sessions.filter((session) => session.assignmentRole !== "main");

  return (
    <PageLayout as="article" aria-labelledby="training-plan-title">
      <TrainingPlanHeader plan={plan} workoutCount={mainWorkouts.length} actions={actions} />
      <section className={trainingPlanViewStyles.section} aria-labelledby="training-plan-workouts">
        <SectionHeader
          id="training-plan-workouts"
          title={t("workoutsTitle")}
          actions={
            <>
              {/* Adding workouts arrives with the plan editor of KZ-E06-T29. */}
              <Button
                tone="general"
                disabled
                aria-describedby="training-plan-new-workout-unavailable"
              >
                <Plus aria-hidden />
                {t("newWorkout")}
              </Button>
              <span id="training-plan-new-workout-unavailable" className="sr-only">
                {t("newWorkoutUnavailable")}
              </span>
            </>
          }
        />
        {plan.sessions.length === 0 ? (
          <PageState
            titleId="training-plan-no-workouts"
            headingLevel={2}
            title={t("noWorkoutsTitle")}
            description={t("noWorkoutsDescription")}
          />
        ) : null}
        {mainWorkouts.length ? (
          <ol className={trainingPlanViewStyles.workouts} aria-label={t("workouts")}>
            {mainWorkouts.map((session, index) => (
              <li key={session.sessionId}>
                <TrainingPlanWorkoutCard
                  planVersionId={plan.id}
                  session={session}
                  marker={workoutLetter(index)}
                  rename={actions.renameWorkout}
                />
              </li>
            ))}
          </ol>
        ) : null}
      </section>
      {warmups.length ? (
        <section className={trainingPlanViewStyles.section} aria-labelledby="training-plan-warmups">
          <SectionHeader id="training-plan-warmups" title={t("warmupsTitle")} />
          <ul className={trainingPlanViewStyles.workouts}>
            {warmups.map((session) => (
              <li key={session.sessionId}>
                <TrainingPlanWorkoutCard
                  planVersionId={plan.id}
                  session={session}
                  marker={null}
                  rename={actions.renameWorkout}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PageLayout>
  );
}

/** A, B, C… in the plan order; past Z, the position. */
function workoutLetter(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}
