import { Badge } from "@fradelli/ui/badge";
import { useTranslations } from "next-intl";

import { trainingActivityCardStyles as styles } from "@/features/training/ui/components/training-day-page/components/training-activity-card/training-activity-card.styles";
import { TrainingExercise } from "@/features/training/ui/components/training-day-page/components/training-session/components/training-exercise/training-exercise";
import type { WorkoutWarmupProps } from "./workout-warmup.types";

/** The warm-up of a workout: to read before it starts, and to check during and after it. */
export function WorkoutWarmup({ session, record }: WorkoutWarmupProps) {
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
        {session.exercises.map((exercise, index) => (
          <TrainingExercise
            // The program and the schedule give the same exercise other prescription IDs.
            key={`${exercise.exerciseId}:${index}`}
            exercise={exercise}
            sessionId={session.sessionId}
            role="preparation"
            {...record?.(exercise)}
          />
        ))}
      </div>
    </section>
  );
}
