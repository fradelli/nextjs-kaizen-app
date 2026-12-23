/** A, B, C… in the plan order; past Z, the position. */
export function trainingWorkoutLetter(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}
