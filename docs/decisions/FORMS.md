# Forms

- **Type:** Decision.
- **Area:** Frontend architecture.
- **Related tasks:** [KZ-E12-T36](https://github.com/fradelli/playbook/blob/main/projects/kaizen/epics/E12-code-health/T36-add-form-foundation.md).
- **Date:** 2026-12-30.
- **Status:** Approved by the owner on 2026-12-30.

How Kaizen builds a form and shows what is wrong in it. For anyone who creates or migrates a form.

## Context

Before this decision the forms used four different patterns. The workout screen counted the wrong fields without saying which ones, and other forms relied on browser messages or on one message for the whole form.

## Decision

Approved by the owner on 2026-12-30: use React Hook Form in every form of the app, so that the person sees where the error is before saving.

1. An error shows below its field. After a failed save, a summary above the fields lists each error, and choosing one goes to its field.
2. A field is checked when the person leaves it, then on each key. Saving checks everything.
3. A wrong field does not disable the save button. Pressing it shows what is wrong.

The [React Hook Form standard](https://github.com/fradelli/playbook/blob/main/standards/frontend/react-hook-form.md) of the playbook has the general rules. This document has only what is specific to Kaizen.

## When to use React Hook Form

| Case | Use |
| --- | --- |
| The person can type or choose a value that the app refuses | React Hook Form |
| Search box, filter, or single switch | The control alone |
| Button that sends only hidden values, or a confirmation | The control alone |

A control of the last two rows has no error to show. The older forms migrate in KZ-E12-T37 to KZ-E12-T40, KZ-E12-T10, and KZ-E11-T09.

## How to build a form

- Create the form with `mode: "onTouched"` and `zodResolver`, and put `noValidate` on the `form` element.
- Keep the schema, default values, and command in `<component>.form.ts`, next to the component.
- Wrap each control in `FormField` (`src/components/shared/form-field/`). It connects the label, help, and error to the control.
- Put `FormErrorSummary` (`src/components/shared/form-error-summary/`) above the fields, and pass the fields in screen order.
- Put the buttons in `FormActions` (`src/components/shared/form-actions/`). Without it, the error of the field just left moves the button during the press, and the click is lost.
- Pass `disabled` to the control, not to `register`, which would remove the value.
- When a rule reads several fields, choose the field that shows the error, and call `trigger` on it when any of the others changes while it has an error.

## What the server refuses

- Turn the issues of the server (`itemId`, `field`, `code`) into errors with `formErrorsFromIssues` (`src/lib/forms/form-issues.ts`). Two issues on one field are one error.
- Show the error of a field with `setError(name, …)`, and any other reason, such as a conflict or no connection, with `setError("root.server", …)`. The summary shows that message and does not count it as a field.
- Keep what was typed in both cases.
- In the schedule, pass `onRefused` to `saveMutation` and give the reason to `useRefusedSave`. Without `onRefused`, the reason shows as a notification.

## Cost

Measured on 2026-12-31 in production builds, as the sum of the scripts that the HTML of the page references:

| Page | Before | After | Growth |
| --- | --- | --- | --- |
| `/workout`, with both migrated forms | 433.8 kB gzip | 450.6 kB gzip | 16.8 kB gzip (49.3 kB raw) |
| `/nutrition`, without a migrated form | 286.7 kB gzip | 286.7 kB gzip | none |

## Alternatives

- `useActionState` with the errors of the Server Action: it shows an error only after a request, and the owner asked to see it before saving.
- `useState` for each field: it is the pattern that led to four different behaviors.
