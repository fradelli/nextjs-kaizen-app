"use client";

import { Alert, AlertAction, AlertDescription, AlertTitle } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import { NextIntlClientProvider, useTranslations } from "next-intl";

import { globalErrorMessages } from "./global-error-state.constants";
import { globalErrorStateStyles } from "./global-error-state.styles";
import type { GlobalErrorStateProps } from "./global-error-state.types";

function GlobalErrorContent({ retry }: Pick<GlobalErrorStateProps, "retry">) {
  const t = useTranslations("routeStates.globalError");
  return (
    <main className={globalErrorStateStyles.root}>
      <section className={globalErrorStateStyles.section} aria-labelledby="global-error-title">
        <Alert variant="destructive">
          <AlertTitle id="global-error-title" className={globalErrorStateStyles.title}>
            <h1>{t("title")}</h1>
          </AlertTitle>
          <AlertDescription>{t("description")}</AlertDescription>
          <AlertAction>
            <Button type="button" onClick={retry}>
              {t("retry")}
            </Button>
          </AlertAction>
        </Alert>
      </section>
    </main>
  );
}

/**
 * Replaces the root layout after it fails, so it brings its own translation provider with only
 * the messages of this screen.
 */
export function GlobalErrorState({ locale, retry }: GlobalErrorStateProps) {
  return (
    <NextIntlClientProvider
      locale={locale}
      messages={globalErrorMessages[locale]}
      timeZone="America/Sao_Paulo"
    >
      <GlobalErrorContent retry={retry} />
    </NextIntlClientProvider>
  );
}
