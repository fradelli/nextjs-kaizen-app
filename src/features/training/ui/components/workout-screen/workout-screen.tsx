"use client";

import { Button } from "@fradelli/ui/button";
import { Collapsible, CollapsibleContent } from "@fradelli/ui/collapsible";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { WorkoutMetrics } from "@/features/training/ui/components/workout-metrics/workout-metrics";
import { workoutScreenStyles as styles } from "./workout-screen.styles";
import type { WorkoutScreenProps } from "./workout-screen.types";

/**
 * The one screen of a workout, for creating, editing, running, and reading it: the way back and the
 * actions, the name, the metrics, and then the exercises. Only its content follows the moment.
 */
export function WorkoutScreen({
  ref,
  back,
  tools,
  title,
  titleId,
  description,
  badge,
  metrics,
  warmup,
  children,
}: WorkoutScreenProps) {
  const t = useTranslations("training");
  const [warmupOpen, setWarmupOpen] = useState(false);
  return (
    <article
      ref={ref}
      tabIndex={ref ? -1 : undefined}
      aria-labelledby={titleId}
      data-workout-screen
      className={styles.root}
    >
      <header className={styles.header}>
        <div className={styles.top}>
          {back}
          <div className={styles.tools}>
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
            {tools}
          </div>
        </div>
        {title ? (
          <div className={styles.heading}>
            <div className="min-w-0">
              <div className={styles.name}>{title}</div>
              {description ? <p className={styles.description}>{description}</p> : null}
            </div>
            {badge}
          </div>
        ) : null}
        {metrics ? <WorkoutMetrics>{metrics}</WorkoutMetrics> : null}
      </header>
      {warmup ? (
        <Collapsible open={warmupOpen} onOpenChange={setWarmupOpen}>
          <CollapsibleContent>{warmup}</CollapsibleContent>
        </Collapsible>
      ) : null}
      {children}
    </article>
  );
}
