"use client";
import { Input } from "@fradelli/ui/input";
import { useTranslations } from "next-intl";
import { useFormContext } from "react-hook-form";
import { FormField } from "@/components/shared/form-field/form-field";
import type { TimedActivity } from "../../../../schedule-intent";
import { clockOptions } from "../../../schedule-clock/schedule-clock.constants";
import { ScheduleSelectField } from "../../../schedule-select-field/schedule-select-field";
import { noBlock, type ReservationDraft } from "../../reservation-editor.form";

/** Fields that show the rules about the whole interval. */
const intervalFields = ["endTime", "blockId"] as const;

export function ReservationEditorFields({ blocks }: { blocks: readonly TimedActivity[] }) {
  const t = useTranslations("schedule");
  const { getFieldState, register, trigger } = useFormContext<ReservationDraft>();
  const check = (wrong: boolean) => {
    const names = intervalFields.filter((name) => getFieldState(name).invalid === wrong);
    if (names.length > 0) void trigger(names);
  };
  // Any field of the interval may correct an error that another one shows.
  const onChange = () => check(true);
  // The interval is complete only after its end, so leaving the start does not check it. An error
  // stays until a change: the focus leaves the end also to show what the server refused.
  const onBlur = () => check(false);
  return (
    <>
      <FormField<ReservationDraft> name="startDate" label={t("startDate")}>
        {(control) => (
          <Input type="date" aria-required {...control} {...register("startDate", { onChange })} />
        )}
      </FormField>
      <div className="grid grid-cols-2 gap-2">
        <ScheduleSelectField<ReservationDraft>
          label={t("startTime")}
          items={clockOptions}
          registration={register("startTime", { onChange })}
        />
        <ScheduleSelectField<ReservationDraft>
          label={t("endTime")}
          items={clockOptions}
          registration={register("endTime", { onChange, onBlur })}
        />
      </div>
      <FormField<ReservationDraft> name="endDate" label={t("endDate")}>
        {(control) => (
          <Input
            type="date"
            aria-required
            {...control}
            {...register("endDate", { onChange, onBlur })}
          />
        )}
      </FormField>
      <ScheduleSelectField<ReservationDraft>
        label={t("block")}
        items={[
          { value: noBlock, label: t("noBlock") },
          ...blocks.map((row) => ({ value: row.id, label: row.title })),
        ]}
        registration={register("blockId", { onChange })}
      />
    </>
  );
}
