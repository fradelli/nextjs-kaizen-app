import { z } from "zod";

export const RECENT_LIMIT = 30;
export const FAVORITE_LIMIT = 500;
const FREQUENT_LIMIT = 200;

const id = z.string().min(1).max(200);

// Loose, because stored values can still hold the equipment environments that the picker had.
// Refusing them would drop the favorites and recent exercises of the same row.
const preferencesSchema = z.looseObject({
  recent: z.array(id).max(RECENT_LIMIT),
  frequent: z.record(id, z.int().min(1)),
  favorites: z.array(id).max(FAVORITE_LIMIT),
});

export type ExercisePickerPreferences = z.infer<typeof preferencesSchema>;

export const exercisePickerPreferencesChangeSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("favorite"), exerciseId: id, favorite: z.boolean() }),
  z.strictObject({ kind: z.literal("used"), exerciseIds: z.array(id).min(1).max(100) }),
]);

export type ExercisePickerPreferencesChange = z.infer<typeof exercisePickerPreferencesChangeSchema>;

export const emptyExercisePickerPreferences = (): ExercisePickerPreferences => ({
  recent: [],
  frequent: {},
  favorites: [],
});

/** A stored value that is missing or no longer valid reads as no preferences, never as an error. */
export function parseExercisePickerPreferences(value: unknown): ExercisePickerPreferences {
  const parsed = preferencesSchema.safeParse(value);
  return parsed.success ? parsed.data : emptyExercisePickerPreferences();
}

/** Pure: returns the next preferences and never changes the given ones. */
export function applyExercisePickerPreferencesChange(
  current: ExercisePickerPreferences,
  change: ExercisePickerPreferencesChange,
): ExercisePickerPreferences {
  switch (change.kind) {
    case "favorite": {
      const others = current.favorites.filter((item) => item !== change.exerciseId);
      const favorites = change.favorite ? [change.exerciseId, ...others] : others;
      return { ...current, favorites: favorites.slice(0, FAVORITE_LIMIT) };
    }
    case "used": {
      const used = [...new Set(change.exerciseIds)];
      const recent = [...used, ...current.recent.filter((item) => !used.includes(item))].slice(
        0,
        RECENT_LIMIT,
      );
      const counted = { ...current.frequent };
      for (const exerciseId of used) counted[exerciseId] = (counted[exerciseId] ?? 0) + 1;
      const frequent = Object.fromEntries(
        Object.entries(counted)
          .sort(([, a], [, b]) => b - a)
          .slice(0, FREQUENT_LIMIT),
      );
      return { ...current, recent, frequent };
    }
  }
}

/** Exercise IDs by how often they were added, most frequent first. */
export const frequentExerciseIds = (preferences: ExercisePickerPreferences): string[] =>
  Object.entries(preferences.frequent)
    .sort(([, a], [, b]) => b - a)
    .map(([exerciseId]) => exerciseId);
