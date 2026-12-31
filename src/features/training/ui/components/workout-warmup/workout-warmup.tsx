import { Badge } from "@fradelli/ui/badge";
import { useTranslations } from "next-intl";

import { trainingActivityCardStyles as styles } from "@/features/training/ui/components/training-day-page/components/training-activity-card/training-activity-card.styles";
import { TrainingExercise } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/training-exercise";
import type { WorkoutWarmupProps } from "./workout-warmup.types";

/** The warm-up of a workout that has not started, to read. */
export function WorkoutWarmup({ session }: WorkoutWarmupProps) {
  const t = useTranslations("training");
  return (
    <section className={styles.session}>
      <div className={styles.sessionHeader}>
        <div>
          <h2 className={styles.sessionTitle}>{session.name}</h2>
          <p className={styles.sessionMetadata}>
            {session.targetDurationMinutes} {t("minutes")}
          </p>
        </div>
        <Badge variant="info">{t("preparation")}</Badge>
      </div>
      <div className={styles.exercises}>
        {session.exercises.map((exercise) => (
          <TrainingExercise
            key={exercise.prescriptionId}
            exercise={exercise}
            sessionId={session.sessionId}
            role="preparation"
          />
        ))}
      </div>
    </section>
  );
}
