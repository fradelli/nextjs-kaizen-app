"use client";

import { NextIntlClientProvider, useTranslations } from "next-intl";

import { RouteError } from "../route-error/route-error";
import { globalErrorMessages } from "./global-error-state.constants";
import { globalErrorStateStyles } from "./global-error-state.styles";
import type { GlobalErrorStateProps } from "./global-error-state.types";

function GlobalErrorContent({ retry }: Pick<GlobalErrorStateProps, "retry">) {
  const t = useTranslations("routeStates.globalError");
  return (
    <main className={globalErrorStateStyles.root}>
      <RouteError
        titleId="global-error-title"
        title={t("title")}
        description={t("description")}
        onRetry={retry}
      />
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
