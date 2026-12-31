"use client";

import { Alert, AlertDescription, AlertTitle } from "@fradelli/ui/alert";
import { Button } from "@fradelli/ui/button";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef } from "react";
import { useFormContext, useFormState, type FieldValues } from "react-hook-form";

import { ActionMessage } from "@/components/shared/action-message/action-message";
import type { FormErrorSummaryProps } from "./form-error-summary.types";

/**
 * What stopped the last save, above the fields: the message of the form (`root.server`), and one
 * link for each wrong field. It has no live region, because the focus goes to the first field.
 */
export function FormErrorSummary<Values extends FieldValues>({
  fields,
}: FormErrorSummaryProps<Values>) {
  const t = useTranslations("forms");
  const titleId = useId();
  const { getFieldState, setFocus } = useFormContext<Values>();
  const formState = useFormState<Values>();
  const formMessage = formState.errors.root?.server?.message;
  const messageRef = useRef<HTMLDivElement>(null);
  // The save button loses the focus while it is disabled, and a message has no field to go to.
  useEffect(() => {
    if (formMessage && document.activeElement === document.body) messageRef.current?.focus();
  }, [formMessage]);
  const wrong = formState.isSubmitted
    ? fields.flatMap(({ name, label }) => {
        const { invalid, error } = getFieldState(name, formState);
        return invalid ? [{ name, label, message: error?.message }] : [];
      })
    : [];
  return (
    <>
      {formMessage ? (
        <div ref={messageRef} tabIndex={-1}>
          <ActionMessage tone="error">{formMessage}</ActionMessage>
        </div>
      ) : null}
      {wrong.length > 0 ? (
        <Alert variant="destructive" role="group" aria-labelledby={titleId}>
          <AlertTitle id={titleId}>{t("wrongFields", { count: wrong.length })}</AlertTitle>
          <AlertDescription>
            <ul className="flex flex-col gap-1">
              {wrong.map(({ name, label, message }) => (
                <li key={name}>
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto justify-start border-0 p-0 text-left whitespace-normal text-foreground underline"
                    onClick={() => setFocus(name)}
                  >
                    {message ? `${label}: ${message}` : label}
                  </Button>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}
