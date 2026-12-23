"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

import type { TrainingActionState, TrainingFormAction } from "../training-action.types";

const initialState: TrainingActionState = { status: "idle" };

export function useTrainingActionFeedback(
  action: TrainingFormAction,
  { refreshOnSaved = true }: { refreshOnSaved?: boolean } = {},
) {
  const router = useRouter();
  const t = useTranslations("training");
  const [state, formAction, pending] = useActionState<TrainingActionState, FormData>(
    async (previous, formData) => {
      try {
        return await action(previous, formData);
      } catch {
        // Without this, a failed connection replaces the screen with the error page.
        return { status: "invalid", message: t("saveUnconfirmed") };
      }
    },
    initialState,
  );

  useEffect(() => {
    if (refreshOnSaved && state.status === "saved") router.refresh();
  }, [router, state, refreshOnSaved]);

  return { state, formAction, pending };
}
