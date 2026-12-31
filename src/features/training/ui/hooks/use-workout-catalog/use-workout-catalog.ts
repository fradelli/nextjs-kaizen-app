"use client";

import { useContext, useEffect, useMemo, useState } from "react";

import type { CatalogOption } from "@/features/training/application/catalog.types";
import type { TrainingPlanExercise } from "@/features/training/domain/training-plan-composition.types";
import { ExercisePickerContext } from "@/features/training/ui/components/exercise-picker-provider/exercise-picker-provider";

const none: readonly TrainingPlanExercise[] = [];
const noItems: readonly CatalogOption[] = [];

/** The catalog items of a workout: the ones the page has, and the others, loaded once. */
export function useWorkoutCatalog(
  exercises: readonly TrainingPlanExercise[] = none,
  pageItems: readonly CatalogOption[] = noItems,
) {
  const searchCatalog = useContext(ExercisePickerContext)?.searchCatalog;
  const [loaded, setItems] = useState<readonly CatalogOption[]>([]);
  const [failed, setFailed] = useState(false);
  const items = useMemo(() => [...pageItems, ...loaded], [pageItems, loaded]);
  const ids = [...new Set(exercises.map((item) => item.exerciseId))].sort().join(",");

  useEffect(() => {
    const known = new Set(items.map((option) => option.exerciseId));
    const missing = ids ? ids.split(",").filter((id) => !known.has(id)) : [];
    if (!missing.length || !searchCatalog) return;
    let active = true;
    searchCatalog({ ids: missing, limit: 200 }).then(
      (result) => {
        if (!active) return;
        setFailed(false);
        setItems((current) => [...current, ...result.items]);
      },
      () => active && setFailed(true),
    );
    return () => {
      active = false;
    };
    // Loads again only when the set of exercise IDs changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, searchCatalog]);

  return {
    items,
    failed,
    add: (added: readonly CatalogOption[]) => setItems((current) => [...current, ...added]),
  };
}
