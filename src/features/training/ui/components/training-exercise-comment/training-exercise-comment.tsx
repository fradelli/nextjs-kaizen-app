"use client";

import { Button } from "@fradelli/ui/button";
import { Textarea } from "@fradelli/ui/textarea";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { TrainingActivityModal } from "@/features/training/ui/components/training-day-page/components/training-activity-modal/training-activity-modal";
import type { TrainingExerciseCommentProps } from "./training-exercise-comment.types";

/** The note of an exercise: of one workout while it runs, or of the program while it is edited. */
export function TrainingExerciseComment({
  comment,
  description,
  maxLength = 1000,
  disabled,
  onSave,
}: TrainingExerciseCommentProps) {
  const t = useTranslations("training");
  const [typed, setTyped] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        data-no-drag
        onClick={() => setTyped(comment)}
      >
        {t("comment")}
      </Button>
      {typed === null ? null : (
        <TrainingActivityModal
          busy={false}
          title={t("comment")}
          restoreFocusRef={trigger}
          onRequestClose={() => setTyped(null)}
          footer={
            <Button
              onClick={() => {
                onSave(typed);
                setTyped(null);
              }}
            >
              {t("save")}
            </Button>
          }
        >
          {description ? <p className="text-muted-foreground">{description}</p> : null}
          <Textarea
            aria-label={t("comment")}
            value={typed}
            maxLength={maxLength}
            onChange={(event) => setTyped(event.currentTarget.value)}
          />
        </TrainingActivityModal>
      )}
    </>
  );
}
