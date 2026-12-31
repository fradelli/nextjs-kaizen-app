// Catalog group values are stable across display locales. Unknown groups keep their labels.
const thumbnails = new Map<string, string>([
  ["Peito", "peito"],
  ["Costas", "costas"],
  ["Ombros", "ombros"],
  ["Bíceps", "biceps"],
  ["Tríceps", "triceps"],
  ["Antebraços", "antebracos"],
  ["Abdômen e core", "abdomen-e-core"],
  ["Lombar", "lombar"],
  ["Glúteos", "gluteos"],
  ["Quadríceps", "quadriceps"],
  ["Posteriores de coxa", "posteriores-de-coxa"],
  ["Adutores", "adutores"],
  ["Abdutores", "abdutores"],
  ["Flexores do quadril", "flexores-do-quadril"],
  ["Panturrilhas", "panturrilhas"],
  ["Tibiais anteriores", "tibiais-anteriores"],
]);

export function muscleThumbnail(group: string) {
  const slug = thumbnails.get(group);
  return slug ? "/exercise-filters/muscles/" + slug + ".png" : undefined;
}
