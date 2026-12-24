"use client";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";

import { routeErrorStyles } from "./route-error.styles";
import type { RouteErrorProps } from "./route-error.types";

/** A page that failed to load, with a way to try again. */
export function RouteError({ titleId, title, description, onRetry, actions }: RouteErrorProps) {
  const t = useTranslations("routeStates.error");
  return (
    <section className={routeErrorStyles.root} aria-labelledby={titleId}>
      <Alert variant="destructive">
        <AlertTitle id={titleId} className={routeErrorStyles.title}>
          <h1>{title}</h1>
        </AlertTitle>
        <AlertDescription>{description}</AlertDescription>
        <AlertAction className={routeErrorStyles.actions}>
          <Button type="button" onClick={onRetry}>
            {t("retry")}
          </Button>
          {actions}
        </AlertAction>
      </Alert>
    </section>
  );
}
