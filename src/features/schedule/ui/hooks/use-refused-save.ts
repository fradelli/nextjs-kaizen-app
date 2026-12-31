import { useTranslations } from "next-intl";
import type { FieldPath, FieldValues, UseFormReturn } from "react-hook-form";
import { formErrorsFromIssues } from "@/lib/forms/form-issues";
import type { ScheduleRefusal } from "../components/schedule-workspace/hooks/use-schedule-mutations";
import { refusalIssue } from "../schedule-refusal";

/** Shows a refused save at the field it is about, or as the message of the form. */
export function useRefusedSave<Input extends FieldValues, Output>({
  getValues,
  setError,
}: UseFormReturn<Input, unknown, Output>) {
  const t = useTranslations("schedule.errors");
  return (refusal: ScheduleRefusal) => {
    const errors = formErrorsFromIssues([refusalIssue(refusal)], {
      fieldOf: ({ field }) => (field in getValues() ? (field as FieldPath<Input>) : null),
      messageOf: ({ message }) => t(message),
    });
    errors.fields.forEach(({ name, message }, index) =>
      setError(name, { type: "server", message }, { shouldFocus: index === 0 }),
    );
    if (errors.form.length > 0)
      setError("root.server", { type: "server", message: errors.form.join(" ") });
  };
}
