"use client";

import { Checkbox } from "@fradelli/ui/checkbox";
import { Field, FieldLabel } from "@fradelli/ui/field";
import { Input } from "@fradelli/ui/input";
import { useTranslations } from "next-intl";

import {
  isTrainingSetPerformed,
  requiredDirections,
} from "@/features/training/ui/hooks/use-training-exercise-draft/use-training-exercise-draft.utils";
import { trainingSetRowStyles } from "./training-set-row.styles";
import type { TrainingSetRowProps } from "./training-set-row.types";
import { trainingSetColumns, trainingSetUnitKey } from "./training-set-row.utils";

/** One set of a workout: its number, a reference, the load and measures done, and its check. */
export function TrainingSetRow({
  exercise,
  set,
  ordinal,
  marker,
  reference,
  placeholders,
  fields: replacement,
  disabled = false,
  onMeasure,
  onToggle,
}: TrainingSetRowProps) {
  const t = useTranslations("training");
  const { dose, loadApplicable } = exercise;
  const bySide = dose.scope === "each_side";
  const warm = set.kind === "warmup";
  const performed = isTrainingSetPerformed(set, dose, loadApplicable);
  const checked = set.confirmed === true;
  const inputId = (field: string) => `${exercise.prescriptionId}-${set.setNumber}-${field}`;
  const fields =
    dose.scope === "total"
      ? [
          { key: "value", label: t(trainingSetUnitKey(dose.unit)), value: set.value },
          ...(dose.unit === "distance_time"
            ? [{ key: "durationSeconds", label: t("seconds"), value: set.durationSeconds ?? "" }]
            : []),
        ]
      : bySide
        ? [
            { key: "leftValue", label: t("left"), value: set.leftValue },
            { key: "rightValue", label: t("right"), value: set.rightValue },
          ]
        : requiredDirections(dose.scope).map((d) => ({
            key: `direction:${d}`,
            label: t(`directions.${d}`),
            value: set.directionValues[d] ?? "",
          }));

  return (
    <div
      data-performed={performed}
      className={`${trainingSetColumns(dose.scope)} ${trainingSetRowStyles.row}`}
    >
      {marker ?? (
        <span
          className={`${trainingSetRowStyles.badge} ${warm ? "text-status-warning" : "text-foreground"}`}
          aria-label={
            warm ? t("warmupSet", { number: ordinal }) : t("setNumber", { number: ordinal })
          }
        >
          {warm ? "W" : ordinal}
        </span>
      )}
      {reference}
      {replacement ? (
        <>
          {replacement.load}
          <div className={bySide ? "col-span-2" : "grid gap-1"}>{replacement.measures}</div>
        </>
      ) : (
        <>
          <Field>
            <FieldLabel className="sr-only" htmlFor={inputId("load")}>
              {`${t("setNumber", { number: ordinal })} ${t("load", { unit: exercise.loadUnit ?? "kg" })}`}
            </FieldLabel>
            <Input
              id={inputId("load")}
              type="number"
              min={0}
              step="0.001"
              inputMode="decimal"
              disabled={disabled || !loadApplicable}
              value={loadApplicable ? set.loadKg : ""}
              placeholder={loadApplicable ? placeholders?.loadKg : undefined}
              aria-describedby={`${exercise.prescriptionId}-title`}
              onChange={(event) => onMeasure?.("loadKg", event.currentTarget.value)}
              className={`min-w-0 text-center ${checked && loadApplicable ? "border-status-success-border" : ""}`}
            />
          </Field>
          <div className={bySide ? "col-span-2 grid grid-cols-2 gap-2" : "grid gap-1"}>
            {fields.map((field) => (
              <Field
                key={field.key}
                orientation={bySide ? "horizontal" : "vertical"}
                className={bySide ? "flex-row flex-nowrap items-center gap-1" : undefined}
              >
                <FieldLabel
                  htmlFor={inputId(field.key)}
                  className={
                    fields.length > 1
                      ? "w-auto! flex-none! items-center gap-1 text-xs sm:text-sm"
                      : "sr-only"
                  }
                >
                  <span className="sr-only">{t("setNumber", { number: ordinal })} </span>
                  {bySide ? <span className="sr-only">{field.label}</span> : null}
                  {bySide ? t(field.key === "leftValue" ? "leftShort" : "rightShort") : field.label}
                </FieldLabel>
                <Input
                  id={inputId(field.key)}
                  className={`min-w-0 text-center ${checked ? "border-status-success-border" : ""}`}
                  type="number"
                  min={0}
                  step="1"
                  inputMode="decimal"
                  disabled={disabled}
                  value={field.value}
                  placeholder={
                    field.key === "durationSeconds"
                      ? placeholders?.durationSeconds
                      : placeholders?.measure
                  }
                  onChange={(event) => onMeasure?.(field.key, event.currentTarget.value)}
                  aria-describedby={`${exercise.prescriptionId}-title`}
                />
              </Field>
            ))}
          </div>
        </>
      )}
      <Checkbox
        checked={checked}
        aria-label={t("confirmSet", { number: ordinal })}
        disabled={disabled || !performed}
        onCheckedChange={onToggle}
        className="justify-self-center data-checked:border-status-success-border data-checked:bg-status-success-subtle data-checked:text-status-success dark:data-checked:bg-status-success-subtle"
      />
    </div>
  );
}
