"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { CatalogResult, CatalogSearch } from "@/features/training/application/catalog.types";
import type {
  ExercisePickerPreferences,
  ExercisePickerPreferencesChange,
} from "@/features/training/application/exercise-picker-preferences";

/** The server actions the picker calls; the layout passes them so the picker has no server import. */
export type ExercisePickerActions = Readonly<{
  searchCatalog: (query: CatalogSearch) => Promise<CatalogResult>;
  readPreferences: () => Promise<ExercisePickerPreferences>;
  changePreferences: (
    change: ExercisePickerPreferencesChange,
  ) => Promise<ExercisePickerPreferences>;
}>;

/** `null` outside the app layout; most callers need `useExercisePicker`. */
export const ExercisePickerContext = createContext<ExercisePickerActions | null>(null);

export function ExercisePickerProvider({
  searchCatalog,
  readPreferences,
  changePreferences,
  children,
}: ExercisePickerActions & Readonly<{ children: ReactNode }>) {
  return (
    <ExercisePickerContext.Provider value={{ searchCatalog, readPreferences, changePreferences }}>
      {children}
    </ExercisePickerContext.Provider>
  );
}

export function useExercisePicker(): ExercisePickerActions {
  const value = useContext(ExercisePickerContext);
  if (!value) throw new Error("useExercisePicker needs an ExercisePickerProvider.");
  return value;
}
