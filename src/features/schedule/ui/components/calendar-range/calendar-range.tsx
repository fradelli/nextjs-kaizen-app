"use client";

import { useCallback, useMemo, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@fradelli/ui/button";
import { TrainingActivityEditorContent } from "@/features/training/ui/components/training-day-page/components/training-activity-editor-content/training-activity-editor-content";
import { TrainingDayPage } from "@/features/training/ui/components/training-day-page/training-day-page";
import { mergeRanges } from "../../../application/schedule-range.utils";
import { CalendarGrid } from "../calendar-grid/calendar-grid";
import { ScheduleControls } from "../schedule-controls/schedule-controls";
import { ScheduleWorkspace } from "../schedule-workspace/schedule-workspace";
import type { CalendarRangeProps, VisibleDay } from "./calendar-range.types";
import { useCalendarDays } from "./hooks/use-calendar-days";
import { useCalendarView } from "./hooks/use-calendar-view";
import { usePlanTraining } from "./hooks/use-plan-training";

export function CalendarRange({
  initialDays,
  resolution: initialResolution,
  actions,
  mutate,
  loadTrainingDay,
  ...entities
}: CalendarRangeProps) {
  const t = useTranslations("training");
  const { dates, selectedDate, view, resolution, changeCount } = useCalendarView(
    initialResolution,
    initialDays.length,
  );
  const { cache, days, hasFailure } = useCalendarDays(initialDays, dates);
  const training = usePlanTraining(loadTrainingDay);
  const { planned } = training;
  const trainingTrigger = useRef<HTMLButtonElement>(null);
  const range = useMemo(
    () => mergeRanges(days.flatMap((day) => (day.schedule ? [day.schedule] : []))),
    [days],
  );
  // Stable: the day columns are memoized.
  const trainingChanged = useCallback((changed: string[]) => cache.invalidate(changed), [cache]);
  return (
    <ScheduleWorkspace
      {...entities}
      date={selectedDate}
      visibleDates={dates}
      range={range}
      mutate={(command) => mutate(command, [...cache.snapshot().days.keys()])}
      onCalendarPatch={(patch) => cache.applyPatch(patch)}
      requestTraining={days.some(hasPlan) ? training.plan : undefined}
    >
      <TrainingDayPage
        dateResolution={resolution}
        view={view}
        onCountChange={changeCount}
        onNavigate={(href) => window.history.pushState(null, "", href)}
        controls={<ScheduleControls />}
      >
        {hasFailure && <Button onClick={() => cache.retry()}>{t("retry")}</Button>}
        <CalendarGrid
          days={days}
          selectedDate={selectedDate}
          view={view}
          actions={actions}
          loadTrainingDay={loadTrainingDay}
          onTrainingChanged={trainingChanged}
        />
      </TrainingDayPage>
      {planned && (
        <TrainingActivityEditorContent
          {...planned}
          actions={actions}
          triggerRef={trainingTrigger}
          onClose={training.close}
          onCommitted={(target) => {
            training.close();
            cache.invalidate([planned.civilDate, target]);
          }}
        />
      )}
    </ScheduleWorkspace>
  );
}

function hasPlan(day: VisibleDay) {
  return Boolean(
    ("hasActivePlan" in day && day.hasActivePlan) || ("availablePlan" in day && day.availablePlan),
  );
}
