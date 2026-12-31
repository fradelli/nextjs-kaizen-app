"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import { WorkoutContainer } from "@/features/training/ui/components/workout-container/workout-container";
import { useProgramDraft } from "@/features/training/ui/hooks/use-program-draft/use-program-draft";
import { returnToPreviousPage } from "@/features/training/ui/lib/previous-page/previous-page";
import type { ScheduledWorkoutProps } from "./scheduled-workout.types";

/** A workout of the schedule: editing it before it starts changes its program, for the next ones too. */
export function ScheduledWorkout({
  activity,
  civilDate,
  workout,
  program: page,
  save,
  actions,
}: ScheduledWorkoutProps) {
  const t = useTranslations("training");
  const router = useRouter();
  const draft = useProgramDraft({
    snapshot: page?.snapshot ?? null,
    catalog: page?.catalog ?? [],
    save,
    activity: { activityId: activity.id, civilDate },
    onSaved: () => router.refresh(),
  });
  // A workout that ended, or left its program, no longer follows the working copy.
  const program = page ? draft : null;
  const current = program?.composition.workouts.find((item) => item.id === workout.id) ?? workout;
  // Another device may have left this very workout running; it resumes here.
  const own = program?.resumeHref?.includes(encodeURIComponent(activity.id)) ?? false;
  return (
    <WorkoutContainer
      activity={activity}
      civilDate={civilDate}
      workout={current}
      program={program}
      history={page?.history}
      back={{
        href: `/workout?date=${encodeURIComponent(civilDate)}`,
        label: t("backToDay"),
        onBack: returnToPreviousPage,
        leavesProgram: true,
      }}
      actions={actions}
      own={own}
      canStart={
        current.exercises.length > 0 &&
        (!program || (!program.dirty && !program.pending && (!program.locked || own)))
      }
    />
  );
}
