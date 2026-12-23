/** The stored plan or day has a reference that cannot be resolved; no partial day is shown. */
export class NutritionProjectionError extends Error {
  constructor(readonly code: "INVALID_REFERENCE") {
    super(code);
    this.name = "NutritionProjectionError";
  }
}
