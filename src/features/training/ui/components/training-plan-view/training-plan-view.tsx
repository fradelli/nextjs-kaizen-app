import { useTranslations } from "next-intl";

import { TrainingPlanEmptyState } from "./components/training-plan-empty-state/training-plan-empty-state";
import { TrainingPlanSession } from "./components/training-plan-session/training-plan-session";
import { trainingPlanViewStyles } from "./training-plan-view.styles";
import type { TrainingPlanViewProps } from "./training-plan-view.types";

export function TrainingPlanView({ plan }: TrainingPlanViewProps) {
  const t = useTranslations("plans");

  return (
    <section className={trainingPlanViewStyles.root} aria-labelledby="training-plan-title">
      <header className={trainingPlanViewStyles.header}>
        <h1 id="training-plan-title" className={trainingPlanViewStyles.title}>
          {t("title")}
        </h1>
        {plan.status === "available" ? (
          <p className={trainingPlanViewStyles.summary}>
            {t("activePlan", { planId: plan.planId, version: plan.version })}
          </p>
        ) : null}
      </header>
      {plan.status === "available" ? (
        <ol className={trainingPlanViewStyles.sessions}>
          {plan.sessions.map((session) => (
            <li key={session.sessionId}>
              <TrainingPlanSession session={session} />
            </li>
          ))}
        </ol>
      ) : (
        <TrainingPlanEmptyState />
      )}
    </section>
  );
}
