import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@fradelli/ui/item";
import { ChevronRight, Clock, Flame, Layers } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import { trainingPlanWorkoutCardStyles } from "./training-plan-workout-card.styles";
import type { TrainingPlanWorkoutCardProps } from "./training-plan-workout-card.types";

/** A navigable summary of one workout: its letter, name, exercise count, and planned duration. */
export function TrainingPlanWorkoutCard({
  planVersionId,
  session,
  marker,
}: TrainingPlanWorkoutCardProps) {
  const t = useTranslations("plans");

  return (
    <Item variant="outline" className={trainingPlanWorkoutCardStyles.root}>
      <ItemMedia
        variant="icon"
        className={
          marker ? trainingPlanWorkoutCardStyles.marker : trainingPlanWorkoutCardStyles.warmupMarker
        }
      >
        {marker ? <span aria-hidden>{marker}</span> : <Flame aria-hidden />}
      </ItemMedia>
      <ItemContent>
        <ItemTitle className={trainingPlanWorkoutCardStyles.title}>
          <Link
            href={`/plans/${encodeURIComponent(planVersionId)}/${encodeURIComponent(session.sessionId)}`}
            className={trainingPlanWorkoutCardStyles.link}
          >
            {formatTrainingDisplayText(session.name)}
          </Link>
        </ItemTitle>
        <ItemDescription className={trainingPlanWorkoutCardStyles.metadata}>
          <span className={trainingPlanWorkoutCardStyles.metadataItem}>
            <Layers aria-hidden />
            {t("exerciseCount", { count: session.exercises.length })}
          </span>
          <span aria-hidden>·</span>
          <span className={trainingPlanWorkoutCardStyles.metadataItem}>
            <Clock aria-hidden />
            <span className="sr-only">{t("plannedDurationLabel")}</span>
            {t("plannedDuration", { minutes: session.targetDurationMinutes })}
          </span>
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        <ChevronRight aria-hidden className={trainingPlanWorkoutCardStyles.chevron} />
      </ItemActions>
    </Item>
  );
}
