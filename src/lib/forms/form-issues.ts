/** What a server rule refused: the item (`null` for the whole form), its field, and the reason. */
export type FormIssue = Readonly<{ itemId: string | null; field: string; code: string }>;

export type FormIssueErrors<Name extends string> = Readonly<{
  /** One error for each field, in the order of the issues. */
  fields: readonly Readonly<{ name: Name; message: string }>[];
  /** Reasons that belong to no field of the form, without repetition. */
  form: readonly string[];
}>;

/**
 * Turns the issues of the server into errors of a form. A field takes the message of its first
 * issue, so that two issues on one field count as one field.
 */
export function formErrorsFromIssues<Name extends string, Issue extends FormIssue>(
  issues: readonly Issue[],
  {
    fieldOf,
    messageOf,
  }: Readonly<{
    /** The form field of an issue, or `null` when the form has no field for it. */
    fieldOf: (issue: Issue) => Name | null;
    messageOf: (issue: Issue) => string;
  }>,
): FormIssueErrors<Name> {
  const fields = new Map<Name, string>();
  const form = new Set<string>();
  for (const issue of issues) {
    const name = fieldOf(issue);
    if (name === null) form.add(messageOf(issue));
    else if (!fields.has(name)) fields.set(name, messageOf(issue));
  }
  return {
    fields: [...fields].map(([name, message]) => ({ name, message })),
    form: [...form],
  };
}
