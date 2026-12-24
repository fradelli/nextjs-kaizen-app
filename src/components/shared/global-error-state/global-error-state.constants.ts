import en from "../../../../messages/en.json";
import ptBR from "../../../../messages/pt-BR.json";
import type { AppLocale } from "@/i18n/locale";

export const globalErrorMessages = {
  en: { routeStates: { error: en.routeStates.error, globalError: en.routeStates.globalError } },
  "pt-BR": {
    routeStates: { error: ptBR.routeStates.error, globalError: ptBR.routeStates.globalError },
  },
} as const satisfies Record<AppLocale, unknown>;
