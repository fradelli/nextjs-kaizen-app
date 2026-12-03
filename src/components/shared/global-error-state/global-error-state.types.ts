import type { AppLocale } from "@/i18n/locale";

export type GlobalErrorStateProps = Readonly<{
  locale: AppLocale;
  retry: () => void;
}>;
