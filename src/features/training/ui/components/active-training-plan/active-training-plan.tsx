import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { PageHeader, PageTitle } from "@/components/shared/page-header/page-header";
import { PageLayout } from "@/components/shared/page-layout/page-layout";
import { PageState } from "@/components/shared/page-state/page-state";
import { SectionHeader } from "@/components/shared/section-header/section-header";
import { TrainingWorkoutCard } from "@/features/training/ui/components/training-workout-card/training-workout-card";
import { trainingWorkoutLetter } from "@/features/training/ui/lib/training-workout-letter";
import { trainingPlanWorkoutHref } from "@/features/training/ui/lib/training-workout-origin/training-workout-origin";
import { activeTrainingPlanStyles } from "./active-training-plan.styles";
import type { ActiveTrainingPlanProps } from "./active-training-plan.types";

/** The workouts of the active plan, read only; each opens its own page, where it can be started. */
export function ActiveTrainingPlan({ plan }: ActiveTrainingPlanProps) {
  const t = useTranslations("trainingPage");
  const tPlans = useTranslations("plans");

  if (!plan) {
    return (
      <PageLayout aria-labelledby="active-training-plan-title">
        {/* Without a plan to name it, the page is named for assistive technology only. */}
        <h1 id="active-training-plan-title" className="sr-only">
          {t("title")}
        </h1>
        <PageState
          titleId="active-training-plan-none"
          title={t("noActivePlanTitle")}
          description={t("noActivePlanDescription")}
          actions={
            <Button asChild>
              <Link href="/programs">{t("choosePlan")}</Link>
            </Button>
          }
        />
      </PageLayout>
    );
  }

  const mainWorkouts = plan.sessions.filter((session) => session.assignmentRole === "main");
  const warmups = plan.sessions.filter((session) => session.assignmentRole !== "main");

  return (
    <PageLayout aria-labelledby="active-training-plan-title">
      <PageHeader
        title={
          <PageTitle id="active-training-plan-title">
            {plan.name ?? tPlans("unnamedPlan")}
          </PageTitle>
        }
        description={
          mainWorkouts.length ? tPlans("workoutCount", { count: mainWorkouts.length }) : null
        }
        actions={
          <Button asChild tone="general">
            <Link href="/programs">{t("changePlan")}</Link>
          </Button>
        }
      />
      {mainWorkouts.length ? (
        <ol className={activeTrainingPlanStyles.workouts} aria-label={tPlans("workouts")}>
          {mainWorkouts.map((session, index) => (
            <li key={session.sessionId}>
              <TrainingWorkoutCard
                href={trainingPlanWorkoutHref(plan.id, session.sessionId, "training")}
                session={session}
                marker={trainingWorkoutLetter(index)}
              />
            </li>
          ))}
        </ol>
      ) : (
        <PageState
          titleId="active-training-plan-no-workouts"
          title={t("noWorkoutsTitle")}
          description={t("noWorkoutsDescription")}
          actions={
            <Button asChild>
              <Link href="/programs">{t("openPlans")}</Link>
            </Button>
          }
        />
      )}
      {warmups.length ? (
        <section
          className={activeTrainingPlanStyles.section}
          aria-labelledby="active-training-plan-warmups"
        >
          <SectionHeader id="active-training-plan-warmups" title={tPlans("warmupsTitle")} />
          <ul className={activeTrainingPlanStyles.workouts}>
            {warmups.map((session) => (
              <li key={session.sessionId}>
                <TrainingWorkoutCard
                  href={trainingPlanWorkoutHref(plan.id, session.sessionId, "training")}
                  session={session}
                  marker={null}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PageLayout>
  );
}
