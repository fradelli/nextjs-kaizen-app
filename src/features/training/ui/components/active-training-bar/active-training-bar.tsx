"use client";
import { Trash2 } from "@fradelli/ui/lucide-icons";
import { TRAINING_ACTIVITY_DRAFT_EVENT } from "../../hooks/use-training-activity-draft/use-training-activity-draft.constants";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Item, ItemActions, ItemContent, ItemTitle, ItemDescription } from "@fradelli/ui/item";
import { StatusIndicator } from "@fradelli/ui/status-indicator";
import { Button } from "@fradelli/ui/button";
import { ActionMessage } from "@/components/shared/action-message/action-message";
import { ConfirmDialog } from "@/components/shared/confirm-dialog/confirm-dialog";
import { useTrainingActivityTimer } from "../../hooks/use-training-activity-timer/use-training-activity-timer";
import {
  discardRecordedRun,
  trainingActivityDraftKey,
  trainingActivityDraftTimerInput,
} from "../../hooks/use-training-activity-draft/use-training-activity-draft.utils";
import type { TrainingActivityExecutionDraft } from "../../hooks/use-training-activity-draft/use-training-activity-draft.types";
import {
  activeWorkoutHref,
  readActiveTrainingDrafts,
  showsWorkout,
} from "./active-training-bar.utils";
import type { ActiveTrainingBarProps } from "./active-training-bar.types";
import styles from "./active-training-bar.module.css";

export function ActiveTrainingBar({ runAction }: ActiveTrainingBarProps) {
  const t = useTranslations("training");
  const router = useRouter();
  const pathname = usePathname();
  const openWorkout = useSearchParams()?.get("workout") ?? null;
  const trigger = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState<TrainingActivityExecutionDraft | null>(null);
  const [confirmation, setConfirmation] = useState<{ key: string; raw: string | null } | null>(
    null,
  );
  const [error, setError] = useState("");
  const [discarding, setDiscarding] = useState(false);
  useEffect(() => {
    function read() {
      try {
        setActive(readActiveTrainingDrafts(window.localStorage)[0] ?? null);
      } catch {
        /* Preserve the current recovery entry when storage is temporarily unavailable. */
      }
    }
    const timer = window.setTimeout(read, 0);
    window.addEventListener("storage", read);
    window.addEventListener(TRAINING_ACTIVITY_DRAFT_EVENT, read);
    window.addEventListener("focus", read);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", read);
      window.removeEventListener(TRAINING_ACTIVITY_DRAFT_EVENT, read);
      window.removeEventListener("focus", read);
    };
  }, [pathname]);
  const seconds = useTrainingActivityTimer(
    active
      ? trainingActivityDraftTimerInput(active)
      : { accumulatedActiveSeconds: 0, currentIntervalStartedAt: null },
  );
  if (!active || showsWorkout(active, pathname, openWorkout)) return null;
  const href = activeWorkoutHref(active);
  const name = typeof active.activityName === "string" ? active.activityName : t("activeWorkout");
  const duration = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
  async function discard() {
    if (!confirmation || !active) return;
    // The server also runs a workout it recorded, and it keeps its program locked.
    const recorded = active.run !== undefined;
    try {
      const latest = window.localStorage.getItem(confirmation.key);
      if (latest !== null && latest !== confirmation.raw) {
        setConfirmation({ ...confirmation, raw: latest });
        setError(t("discardWorkoutChanged"));
        return;
      }
      // A start the server has not confirmed may not be there, so it never holds the discard.
      if (recorded && !active.start) {
        setDiscarding(true);
        const answer = await discardRecordedRun(active, runAction);
        setDiscarding(false);
        if (!answer) {
          setError(t("discardWorkoutUnreachable"));
          return;
        }
      }
      window.localStorage.removeItem(confirmation.key);
      window.dispatchEvent(
        new CustomEvent(TRAINING_ACTIVITY_DRAFT_EVENT, {
          detail: { key: confirmation.key, draft: null },
        }),
      );
      setConfirmation(null);
      setError("");
      if (active.start) await discardRecordedRun(active, runAction);
      if (recorded) router.refresh();
    } catch {
      setError(t("discardWorkoutFailed"));
    }
  }
  return (
    <>
      <Item
        variant="outline"
        size="sm"
        role="complementary"
        data-active-workout
        className={`${styles.bar} bg-surface-elevated`}
        aria-label={t("activeWorkout")}
      >
        <Link href={href} prefetch={false} className={styles.resume}>
          <ItemContent>
            <ItemTitle>
              <StatusIndicator
                tone={active.status === "in_progress" ? "success" : "warning"}
                pulse={active.status === "in_progress"}
                aria-label={t(active.status === "in_progress" ? "inProgress" : "paused")}
              />
              {t("backToWorkout")}
            </ItemTitle>
            <ItemDescription className="flex gap-2">
              <span className={styles.name}>{name}</span>
              <time className="shrink-0 tabular-nums">{duration}</time>
              {active.status === "paused" ? ` · ${t("paused")}` : ""}
            </ItemDescription>
          </ItemContent>
        </Link>
        <ItemActions>
          <Button
            ref={trigger}
            variant="ghost"
            size="icon"
            tone="danger"
            aria-label={t("discardWorkout")}
            onClick={() => {
              try {
                setError("");
                setConfirmation({
                  key: trainingActivityDraftKey(active.civilDate, active.activityId),
                  raw: window.localStorage.getItem(
                    trainingActivityDraftKey(active.civilDate, active.activityId),
                  ),
                });
              } catch {
                setError(t("discardWorkoutFailed"));
              }
            }}
          >
            <Trash2 size={20} aria-hidden="true" />
          </Button>
        </ItemActions>
        {error && !confirmation ? <ActionMessage tone="error">{error}</ActionMessage> : null}
      </Item>
      {confirmation ? (
        <ConfirmDialog
          title={t("discardWorkoutQuestion")}
          description={t("discardWorkoutDescription")}
          confirmLabel={t("discardWorkout")}
          cancelLabel={t("keepWorkout")}
          tone="danger"
          error={error}
          pending={discarding}
          restoreFocusRef={trigger}
          onConfirm={() => void discard()}
          onClose={() => setConfirmation(null)}
        />
      ) : null}
    </>
  );
}
