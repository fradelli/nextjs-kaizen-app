import { Badge } from "@fradelli/ui/badge";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { TrainingPlanSessionCard } from "./components/training-plan-session-card/training-plan-session-card";
import { trainingPlanViewStyles } from "./training-plan-view.styles";
import type { TrainingPlanViewProps } from "./training-plan-view.types";

export function TrainingPlanView({ plan, scheduledStarts, startAction }: TrainingPlanViewProps) {
  const t = useTranslations("plans");

  return (
    <section className={trainingPlanViewStyles.root} aria-labelledby="training-plan-title">
      <header className={trainingPlanViewStyles.header}>
        <Link href="/plans" className={trainingPlanViewStyles.back}>
          <ArrowLeft size={14} aria-hidden />
          {t("backToPlans")}
        </Link>
        <div className={trainingPlanViewStyles.heading}>
          <h1 id="training-plan-title" className={trainingPlanViewStyles.title}>
            {plan.planId}
          </h1>
          <Badge variant={plan.active ? "success" : "secondary"}>
            {plan.active ? t("active") : t("available")}
          </Badge>
        </div>
        <p className={trainingPlanViewStyles.summary}>
          {t("version", { version: plan.version })}
          {plan.active ? null : ` · ${t("inactiveNotice")}`}
        </p>
      </header>
      <ol className={trainingPlanViewStyles.sessions} aria-label={t("workouts")}>
        {plan.sessions.map((session) => (
          <li key={session.sessionId}>
            <TrainingPlanSessionCard
              plan={plan}
              session={session}
              scheduledStart={scheduledStarts[session.sessionId] ?? null}
              startAction={startAction}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}
