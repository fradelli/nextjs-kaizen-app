"use client";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@fradelli/ui/dialog";
import { PersonArmsSpreadIcon } from "@fradelli/ui/icons/PersonArmsSpread";
import { Badge } from "@fradelli/ui/badge";
import { ArrowsInIcon } from "@fradelli/ui/icons/ArrowsIn";
import { ArrowsOutIcon } from "@fradelli/ui/icons/ArrowsOut";
import { CaretDownIcon } from "@fradelli/ui/icons/CaretDown";
import { Button } from "@fradelli/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@fradelli/ui/collapsible";
import { useFormatter, useTranslations } from "next-intl";
import { memo, useEffect, useId, useState, lazy, Suspense, type ComponentType } from "react";
import type { AtlasFigureProps } from "./components/atlas-figure/atlas-figure.types";
import type { AtlasProps } from "./workout-muscle-atlas.types";
import { atlasLevel, summarizeWorkout } from "./workout-muscle-atlas.utils";
import styles from "./workout-muscle-atlas.module.css";

const Figure = lazy<ComponentType<AtlasFigureProps>>(() =>
  import("./components/atlas-figure/atlas-figure")
    .then((m) => ({ default: m.AtlasFigure }))
    .catch(() => ({ default: MissingFigure })),
);
function MissingFigure({ onError }: Pick<AtlasFigureProps, "onError">) {
  useEffect(() => {
    onError();
  }, [onError]);
  return null;
}

export const WorkoutMuscleAtlas = memo(function WorkoutMuscleAtlas({
  session,
  draft,
  completion = false,
  planned = false,
}: AtlasProps & {
  completion?: boolean;
  /** The draft holds the prescription, not what the person did. */
  planned?: boolean;
}) {
  const t = useTranslations("training.atlas");
  const format = useFormatter();
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const id = useId();
  const { scores, eligible, mapped, missing, pending } = summarizeWorkout({ session, draft });
  const ExpandIcon = expanded ? ArrowsInIcon : ArrowsOutIcon;
  const label = t(expanded ? "reduce" : "expand");
  const content = (
    <>
      {failed ? (
        <span>{t("unavailable")}</span>
      ) : (
        <>
          <div
            id={id + "-figures"}
            className={`my-2 grid grid-cols-2 gap-2 ${expanded ? styles.expanded : ""}`}
          >
            {(["front", "back"] as const).map((view) => (
              <figure key={view} className="min-w-0 text-center text-xs text-muted-foreground">
                <div className={styles.figure}>
                  <Suspense fallback={<span>{t("loading")}</span>}>
                    <Figure view={view} scores={scores} onError={() => setFailed(true)} />
                  </Suspense>
                </div>
                <figcaption>{t(view)}</figcaption>
              </figure>
            ))}
          </div>
          <div
            className={`${styles.legend} flex items-center justify-center gap-1 text-xs text-muted-foreground`}
            aria-hidden="true"
          >
            {t("less")}
            <i />
            <i />
            <i />
            <i />
            <i />
            {t("more")}
          </div>
        </>
      )}

      <div className="mt-2 min-w-0">
        {scores.length ? (
          <ul
            aria-label={t("unit")}
            tabIndex={0}
            className={styles.badges}
            onKeyDown={(event) => {
              const rail = event.currentTarget;
              if (event.key === "Home" || event.key === "End") {
                event.preventDefault();
                rail.scrollLeft = event.key === "Home" ? 0 : rail.scrollWidth;
              }
            }}
          >
            {scores.map(({ muscle, score }) => (
              <li key={muscle} className="shrink-0 snap-start">
                <Badge data-level={atlasLevel(score)}>
                  {t(muscle)} <span className="tabular-nums">{format.number(score)}</span>
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p>{t(eligible ? "unknown" : planned ? "emptyPlanned" : "empty")}</p>
        )}
        {missing.length > 0 ? <p>{t("partial", { mapped, eligible })}</p> : null}
        {pending > 0 ? <p>{t("pending", { count: pending })}</p> : null}
      </div>
      <Collapsible className="mt-2">
        <CollapsibleTrigger render={<Button type="button" variant="ghost" className="group" />}>
          {t("details")}
          <CaretDownIcon aria-hidden="true" className="group-aria-expanded:rotate-180" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul>
            {scores.map(({ muscle, score, direct, assisted }) => (
              <li key={muscle} className="border-t border-border py-2">
                <div className="flex justify-between gap-2">
                  <span>{t(muscle)}</span>
                  <b className="tabular-nums">{format.number(score)}</b>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("breakdown", { direct, assisted })}
                </p>
              </li>
            ))}
          </ul>
          {missing.length > 0 ? <p>{t("missing", { names: missing.join(", ") })}</p> : null}
          <p className="text-xs text-muted-foreground">
            {t(planned ? "explanationPlanned" : "explanation")}
          </p>
        </CollapsibleContent>
      </Collapsible>
    </>
  );
  if (completion)
    return (
      <section
        aria-labelledby={id}
        className={`${styles.atlas} min-w-0 rounded-xl border border-border bg-surface p-3 text-sm`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 id={id} className="font-semibold">
              {t("title")}
            </h3>
            <p className="text-xs text-muted-foreground">{t("unit")}</p>
          </div>
          {!failed ? (
            <Button
              type="button"
              size="icon"
              aria-label={label}
              title={label}
              variant="outline"
              aria-expanded={expanded}
              aria-controls={id + "-figures"}
              onClick={() => setExpanded(!expanded)}
            >
              <ExpandIcon aria-hidden="true" />
            </Button>
          ) : null}
        </div>
        {content}
      </section>
    );
  return (
    <Dialog>
      <DialogTrigger
        className={`${styles.atlas} ${styles.preview}`}
        aria-label={t("open")}
        aria-describedby={id}
        title={t("open")}
      >
        {failed ? (
          <PersonArmsSpreadIcon aria-hidden="true" />
        ) : (
          <Suspense fallback={<PersonArmsSpreadIcon aria-hidden="true" />}>
            {(["front", "back"] as const).map((view) => (
              <Figure key={view} view={view} scores={scores} onError={() => setFailed(true)} />
            ))}
          </Suspense>
        )}
        <span id={id} className="sr-only">
          {scores.length
            ? scores.map(({ muscle, score }) => t(muscle) + " · " + format.number(score)).join(", ")
            : t(eligible ? "unknown" : planned ? "emptyPlanned" : "empty")}
        </span>
      </DialogTrigger>
      <DialogContent
        closeLabel={t("close")}
        className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)]"
      >
        <DialogTitle>{t("title")}</DialogTitle>
        <div
          className={`${styles.atlas} ${styles.detail} min-w-0 overflow-y-auto overscroll-contain text-sm`}
        >
          <p className="text-xs text-muted-foreground">{t(planned ? "unitPlanned" : "unit")}</p>
          {content}
        </div>
      </DialogContent>
    </Dialog>
  );
});
