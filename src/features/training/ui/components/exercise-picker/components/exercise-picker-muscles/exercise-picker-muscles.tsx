"use client";

import { Field, FieldLabel } from "@fradelli/ui/field";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { SearchSelect } from "@/components/shared/search-select/search-select";
import { SelectField } from "@/components/shared/select-field/select-field";
import { muscleThumbnail } from "@/features/training/ui/lib/workout-muscle-atlas/muscle-thumbnails";
import { muscleRegion, muscleRegions } from "@/features/training/domain/catalog-muscle-regions";
import { normalize } from "@/features/training/domain/catalog-search";
import { toggleValue } from "../../exercise-picker.utils";
import { ExercisePickerOption } from "../exercise-picker-option/exercise-picker-option";
import type { ExercisePickerMusclesProps } from "./exercise-picker-muscles.types";

const roles = ["principal", "secundario", "estabilizador_relevante", "alvo_de_mobilidade"] as const;

/** The muscle groups by region of the body, then the finer choices about one muscle. */
export function ExercisePickerMuscles({
  result,
  filters,
  query,
  onChange,
}: ExercisePickerMusclesProps) {
  const t = useTranslations("exercisePicker");
  const id = useId();
  const text = normalize(query);
  const any = { value: "", label: t("any") };
  // The name of a muscle finds its group too: "deltoide" leads to the shoulders.
  const names = new Map(
    result.musclesByGroup.map(({ group, muscles }) => [group, normalize(muscles.join(" "))]),
  );
  const found = result.groups.filter(
    (group) => normalize(group).includes(text) || names.get(group)?.includes(text),
  );

  return (
    <>
      <div role="group" aria-label={t("muscles")}>
        {text ? null : (
          <ExercisePickerOption
            label={t("allMuscles")}
            checked={!filters.groups.length}
            onToggle={() => onChange({ groups: [] })}
          />
        )}
        {found.length ? null : (
          <p role="status" className="py-4 fd-text-interface text-muted-foreground">
            {t("noOption")}
          </p>
        )}
        {muscleRegions.map((region) => {
          const groups = found.filter((group) => muscleRegion(group) === region);
          if (!groups.length) return null;
          return (
            <section key={region} aria-label={t(`muscleRegions.${region}`)}>
              <h3 className="pt-4 pb-1 fd-text-interface text-muted-foreground">
                {t(`muscleRegions.${region}`)}
              </h3>
              {groups.map((group) => (
                <ExercisePickerOption
                  key={group}
                  label={group}
                  thumbnail={muscleThumbnail(group)}
                  checked={filters.groups.includes(group)}
                  onToggle={() => onChange({ groups: toggleValue(filters.groups, group) })}
                />
              ))}
            </section>
          );
        })}
      </div>
      {text ? null : (
        <fieldset className="grid gap-3">
          <legend className="mb-3 fd-text-interface font-semibold">{t("moreFilters")}</legend>
          <Field>
            <FieldLabel htmlFor={`${id}-muscle`}>{t("muscle")}</FieldLabel>
            <SearchSelect
              id={`${id}-muscle`}
              className="w-full"
              groups={result.musclesByGroup.map(({ group, muscles }) => ({
                label: group,
                items: muscles,
              }))}
              value={filters.muscle}
              placeholder={t("searchMuscle")}
              emptyLabel={t("noOption")}
              onChange={(muscle) => onChange({ muscle })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-portion`}>{t("portion")}</FieldLabel>
            <SelectField
              id={`${id}-portion`}
              className="w-full"
              value={filters.portion}
              options={[any, ...result.portions.map((value) => ({ value, label: value }))]}
              onChange={(portion) => onChange({ portion })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-role`}>{t("role")}</FieldLabel>
            <SelectField
              id={`${id}-role`}
              className="w-full"
              value={filters.role}
              options={[any, ...roles.map((role) => ({ value: role, label: t(`roles.${role}`) }))]}
              onChange={(role) => onChange({ role })}
            />
          </Field>
        </fieldset>
      )}
    </>
  );
}
