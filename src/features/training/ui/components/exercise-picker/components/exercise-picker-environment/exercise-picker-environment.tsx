"use client";

import { Button } from "@fradelli/ui/button";
import { Input } from "@fradelli/ui/input";
import { Label } from "@fradelli/ui/label";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { SelectField } from "@/components/shared/select-field/select-field";
import type { ExercisePickerEnvironmentProps } from "./exercise-picker-environment.types";

/** A saved list of equipment that hides the exercises that need anything else. */
export function ExercisePickerEnvironment({
  environments,
  filters,
  onFilters,
  onChange,
}: ExercisePickerEnvironmentProps) {
  const t = useTranslations("exercisePicker");
  const id = useId();
  const [name, setName] = useState("");
  const saving = filters.equipmentIds.length > 0;
  if (!environments.length && !saving) return null;

  const save = () => {
    const text = name.trim();
    if (!text) return;
    const environment = {
      id: crypto.randomUUID(),
      name: text,
      equipmentIds: [...filters.equipmentIds],
    };
    onChange({ kind: "saveEnvironment", environment }).then(
      () => {
        setName("");
        onFilters({ ...filters, environmentId: environment.id, showAll: false });
      },
      () => undefined,
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {environments.length ? (
        <>
          <Label htmlFor={id}>{t("environment")}</Label>
          <SelectField
            id={id}
            value={filters.environmentId}
            options={[
              { value: "", label: t("noEnvironment") },
              ...environments.map((item) => ({ value: item.id, label: item.name })),
            ]}
            onChange={(environmentId) => onFilters({ ...filters, environmentId, showAll: false })}
          />
        </>
      ) : null}
      {filters.environmentId ? (
        <>
          <Button
            type="button"
            size="sm"
            variant={filters.showAll ? "secondary" : "outline"}
            aria-pressed={filters.showAll}
            onClick={() => onFilters({ ...filters, showAll: !filters.showAll })}
          >
            {t("showAll")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              const removed = filters.environmentId;
              onChange({ kind: "removeEnvironment", id: removed }).then(
                () => onFilters({ ...filters, environmentId: "" }),
                () => undefined,
              );
            }}
          >
            {t("removeEnvironment")}
          </Button>
        </>
      ) : null}
      {saving ? (
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Input
            value={name}
            maxLength={60}
            placeholder={t("environmentName")}
            aria-label={t("environmentName")}
            className="max-w-48"
            onChange={(event) => setName(event.currentTarget.value)}
          />
          <Button type="button" variant="outline" disabled={!name.trim()} onClick={save}>
            {t("saveEnvironment")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
