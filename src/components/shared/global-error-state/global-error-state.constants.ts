import en from "../../../../messages/en.json";
import ptBR from "../../../../messages/pt-BR.json";
import type { AppLocale } from "@/i18n/locale";

export const globalErrorMessages = {
  en: { routeStates: { globalError: en.routeStates.globalError } },
  "pt-BR": { routeStates: { globalError: ptBR.routeStates.globalError } },
} as const satisfies Record<AppLocale, unknown>;
