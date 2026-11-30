import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { useIntervalText } from "../../../../hooks/use-interval-text";
import type { ScheduleIntent } from "../../../../schedule-intent";
import type { SchedulePreviewStore } from "../../../../schedule-preview-store";

/** Announces where the gesture would end. */
export function ScheduleGestureStatus({ preview }: { preview: SchedulePreviewStore }) {
  const intent = useSyncExternalStore(preview.subscribe, preview.get, () => null);
  const t = useTranslations("schedule");
  const intervalText = useIntervalText();
  const announce = (current: ScheduleIntent) => {
    if (current.kind === "group") return t("dragGroup");
    if (current.error) return t(`errors.${current.error}`);
    const interval = intervalText(current);
    const block = "parent" in current ? current.parent : undefined;
    return block ? t("dragInside", { name: block.title, interval }) : interval;
  };
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {intent && announce(intent)}
    </p>
  );
}
