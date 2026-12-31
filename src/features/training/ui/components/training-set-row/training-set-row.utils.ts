import { trainingSetRowStyles } from "./training-set-row.styles";

export function trainingSetColumns(scope: string): string {
  return `${trainingSetRowStyles.columns} ${
    scope === "each_side" ? trainingSetRowStyles.unilateral : trainingSetRowStyles.bilateral
  }`;
}

/** The message that names the measure of a set. */
export function trainingSetUnitKey(unit: string) {
  if (unit === "seconds" || unit === "contacts") return unit;
  if (unit === "distance" || unit === "distance_time") return "meters";
  return "repetitions";
}
