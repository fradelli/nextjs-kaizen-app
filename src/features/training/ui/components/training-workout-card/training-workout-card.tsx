import { Clock, Flame, Layers } from "lucide-react";
import { useTranslations } from "next-intl";

import { LinkCard } from "@/components/shared/link-card/link-card";
import { Marker } from "@/components/shared/marker/marker";
import { MetaList } from "@/components/shared/meta-list/meta-list";
import { formatTrainingDisplayText } from "@/features/training/ui/lib/training-display-text/training-display-text";
import type { TrainingWorkoutCardProps } from "./training-workout-card.types";

/**
 * One workout or warm-up: its letter or flame, name, exercise count, and planned duration. It is
 * read only unless the page passes a title editor or a menu.
 */
export function TrainingWorkoutCard({
  href,
  session,
  marker,
  editTitle,
  menu,
}: TrainingWorkoutCardProps) {
  const t = useTranslations("plans");

  return (
    <LinkCard
      href={href}
      title={formatTrainingDisplayText(session.name)}
      editTitle={editTitle}
      marker={
        marker ? (
          <Marker>{marker}</Marker>
        ) : (
          <Marker tone="neutral">
            <Flame />
          </Marker>
        )
      }
      description={
        <MetaList
          items={[
            {
              key: "exercises",
              icon: <Layers aria-hidden />,
              value: t("exerciseCount", { count: session.exercises.length }),
            },
            {
              key: "duration",
              icon: <Clock aria-hidden />,
              srLabel: t("plannedDurationLabel"),
              value: t("plannedDuration", { minutes: session.targetDurationMinutes }),
            },
          ]}
        />
      }
      menu={menu}
    />
  );
}
