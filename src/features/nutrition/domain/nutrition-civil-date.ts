const civilDatePattern = /^\d{4}-\d{2}-\d{2}$/;

/** The civil date in America/Sao_Paulo, as `YYYY-MM-DD`. */
export function nutritionToday(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}

export function isNutritionCivilDate(value: string): boolean {
  if (!civilDatePattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** The civil date `days` away; calendar arithmetic, independent of the time zone. */
export function shiftNutritionCivilDate(civilDate: string, days: number): string {
  const date = new Date(`${civilDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
