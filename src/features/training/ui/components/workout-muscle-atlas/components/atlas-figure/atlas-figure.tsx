import { regions } from "../../workout-muscle-atlas.constants";
import { atlasLevel } from "../../workout-muscle-atlas.utils";
import geometry from "@/features/training/ui/lib/workout-muscle-atlas/regions.json";
import type { AtlasFigureProps } from "./atlas-figure.types";

export function AtlasFigure({ view, scores, onError }: AtlasFigureProps) {
  const levels = new Map<string, number>();
  for (const { muscle, score } of scores)
    for (const region of regions[muscle]) levels.set(region, atlasLevel(score));

  // Both views share the same source coordinates and cached texture.
  const x = view === "front" ? 0 : -562;
  return (
    <svg
      viewBox="0 0 562 1210"
      aria-hidden="true"
      focusable="false"
      className="block h-full w-full isolate"
    >
      <g transform={`translate(${x} -72)`}>
        <image href="/training-atlas/atlas.png" width="1122" height="1402" onError={onError} />
        {Object.entries(geometry[view]).map(([key, d]) => {
          const level = levels.get(key.slice(0, -2));
          return level ? (
            <path
              key={key}
              data-region={key}
              d={d}
              fill={`var(--atlas-${level})`}
              opacity=".72"
              className="mix-blend-screen"
            />
          ) : null;
        })}
      </g>
    </svg>
  );
}
