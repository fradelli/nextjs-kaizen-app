"use client";
import { useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@fradelli/ui/button";
import { Input } from "@fradelli/ui/input";
import { useTranslations } from "next-intl";
import { FormProvider, useForm } from "react-hook-form";
import { FormActions } from "@/components/shared/form-actions/form-actions";
import { FormErrorSummary } from "@/components/shared/form-error-summary/form-error-summary";
import { FormField } from "@/components/shared/form-field/form-field";
import type { ScheduleTag } from "../../../application/schedule-command";
import { scheduleColors } from "../../../domain/schedule-colors";
import { useRefusedSave } from "../../hooks/use-refused-save";
import { ScheduleSelectField } from "../schedule-select-field/schedule-select-field";
import { useScheduleWorkspace } from "../schedule-workspace/schedule-workspace.context";
import {
  tagCommand,
  tagFormSchema,
  tagFormValues,
  tagNameMaximum,
  type TagFormInput,
  type TagFormOutput,
} from "./tag-editor.form";

export function TagEditor({
  tag,
  close,
  saved,
}: {
  tag?: ScheduleTag;
  close: () => void;
  saved: (tagId: string) => void;
}) {
  const { pending, saveMutation } = useScheduleWorkspace();
  const t = useTranslations("schedule");
  const tForms = useTranslations("forms");
  const schema = useMemo(
    () =>
      tagFormSchema({
        required: tForms("required"),
        tooLong: tForms("tooLong", { maximum: tagNameMaximum }),
      }),
    [tForms],
  );
  const methods = useForm<TagFormInput, unknown, TagFormOutput>({
    mode: "onTouched",
    resolver: zodResolver(schema),
    defaultValues: tagFormValues(tag),
  });
  const { handleSubmit, register } = methods;
  const showRefusal = useRefusedSave(methods);
  return (
    <FormProvider {...methods}>
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={handleSubmit(async (values) => {
          const result = await saveMutation(tagCommand(values, tag), { onRefused: showRefusal });
          if (result) saved(result.id);
        })}
      >
        <FormErrorSummary<TagFormInput>
          fields={[
            { name: "name", label: t("name") },
            { name: "colorKey", label: t("color") },
          ]}
        />
        <FormField<TagFormInput> name="name" label={t("name")}>
          {(control) => (
            <Input
              autoFocus
              aria-required
              placeholder={t("tagName")}
              // Not through `register`, which would leave the name out of the values.
              disabled={Boolean(tag?.systemKey)}
              {...control}
              {...register("name")}
            />
          )}
        </FormField>
        <ScheduleSelectField<TagFormInput>
          label={t("color")}
          items={scheduleColors.map((value) => ({ value, label: t(`colors.${value}`) }))}
          registration={register("colorKey")}
        />
        <FormActions>
          <Button type="button" variant="ghost" disabled={pending} onClick={close}>
            {t("cancel")}
          </Button>
          <Button type="submit" tone="general" disabled={pending}>
            {t(tag ? "save" : "newTag")}
          </Button>
        </FormActions>
      </form>
    </FormProvider>
  );
}
