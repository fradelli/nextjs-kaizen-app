"use client";

import { Alert, AlertDescription, AlertTitle } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { TrainingActivityModal } from "@/features/training/ui/components/training-day-page/components/training-activity-modal/training-activity-modal";
import type { TrainingExerciseReferenceProps } from "./training-exercise-reference.types";

/** What helps to do an exercise: how to do it and the last workouts, each in its own dialog. */
export function TrainingExerciseReference({ exercise }: TrainingExerciseReferenceProps) {
  const t = useTranslations("training");
  const [open, setOpen] = useState<"tips" | "history" | null>(null);
  const tipsTrigger = useRef<HTMLButtonElement>(null);
  const historyTrigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        ref={tipsTrigger}
        type="button"
        variant="outline"
        size="sm"
        data-no-drag
        onClick={() => setOpen("tips")}
      >
        {t("executionTips")}
      </Button>
      <Button
        ref={historyTrigger}
        type="button"
        variant="outline"
        size="sm"
        data-no-drag
        onClick={() => setOpen("history")}
      >
        {t("exerciseHistory")}
      </Button>
      {open === "tips" ? (
        <TrainingActivityModal
          footer={null}
          busy={false}
          title={t("executionTips")}
          restoreFocusRef={tipsTrigger}
          onRequestClose={() => setOpen(null)}
        >
          <div className="space-y-3">
            {exercise.notes ? <p>{exercise.notes}</p> : null}
            {exercise.instructions.map((text, index) => (
              <p key={`instruction-${index}`}>{text}</p>
            ))}
            {exercise.cues.map((text, index) => (
              <p key={`cue-${index}`}>{text}</p>
            ))}
            {exercise.risks ? (
              <Alert variant="warning">
                <AlertTitle>{t("executionTips")}</AlertTitle>
                <AlertDescription>{exercise.risks}</AlertDescription>
              </Alert>
            ) : null}
          </div>
        </TrainingActivityModal>
      ) : null}
      {open === "history" ? (
        <TrainingActivityModal
          footer={null}
          busy={false}
          title={t("exerciseHistory")}
          restoreFocusRef={historyTrigger}
          onRequestClose={() => setOpen(null)}
        >
          <div className="space-y-4">
            {exercise.history?.length ? (
              exercise.history.map((item, index) => (
                <section key={`${item.date}-${index}`}>
                  <h4>{item.date}</h4>
                  {item.sets.map((set) => (
                    <p key={set.setNumber}>
                      {set.kind === "warmup" ? "W" : set.setNumber} · {set.loadKg ?? "—"}{" "}
                      {exercise.loadApplicable ? exercise.loadUnit : ""} ·{" "}
                      {set.leftValue !== null || set.rightValue !== null
                        ? `${set.leftValue ?? "—"}/${set.rightValue ?? "—"}`
                        : (set.value ?? "—")}{" "}
                      · {set.status === "completed" ? t("exerciseComplete") : t("exercisePartial")}
                    </p>
                  ))}
                </section>
              ))
            ) : (
              <p>{t("noReference")}</p>
            )}
          </div>
        </TrainingActivityModal>
      ) : null}
    </>
  );
}
