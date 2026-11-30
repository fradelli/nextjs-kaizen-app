"use client";
import type { ScheduleColor } from "../../../domain/schedule-colors";
import { useState } from "react";
import { Input } from "@fradelli/ui/input";
import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";
import { ScheduleSelect } from "../schedule-select/schedule-select";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace";
import type { ScheduleTag } from "../../../application/schedule-command";
import { scheduleColors, isScheduleColor } from "../../../domain/schedule-colors";

export function TagEditor({
  tag,
  close,
  saved,
}: {
  tag?: ScheduleTag;
  close: () => void;
  saved: (tagId: string) => void;
}) {
  const s = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const [name, setName] = useState(tag?.name ?? "");
  const [color, setColor] = useState<ScheduleColor>(
    isScheduleColor(tag?.colorKey) ? tag.colorKey : "purple",
  );
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const result = await s.saveMutation(
          tag
            ? {
                kind: "update_tag",
                tagId: tag.id,
                expectedRevision: tag.revision,
                name,
                colorKey: color,
              }
            : { kind: "create_tag", name, colorKey: color },
        );
        if (result) saved(result.id);
      }}
    >
      <Input
        autoFocus
        aria-label={t("name")}
        placeholder={t("tagName")}
        value={name}
        disabled={Boolean(tag?.systemKey)}
        required
        maxLength={200}
        onChange={(event) => setName(event.target.value)}
      />
      <ScheduleSelect
        label={t("color")}
        value={color}
        onChange={(value) => {
          if (isScheduleColor(value)) setColor(value);
        }}
        items={[...scheduleColors.map((value) => ({ value, label: t(`colors.${value}`) }))]}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={s.pending} onClick={close}>
          {t("cancel")}
        </Button>
        <Button type="submit" tone="general" disabled={s.pending}>
          {t(tag ? "save" : "newTag")}
        </Button>
      </div>
    </form>
  );
}
