/** The pages that open a workout of the schedule. */
const openers = /^\/(?:workout|training|programs)(?:\/|$)/;

/**
 * Goes back in the browser when the previous page is one that opens a workout, so it returns as the
 * person left it. Answers whether it did; the caller then follows its own address.
 */
export function returnToPreviousPage(): boolean {
  // The type says it always exists, but older browsers do not have it.
  const navigation = window.navigation as Navigation | undefined;
  const index = navigation?.currentEntry?.index ?? 0;
  const previous = index > 0 ? navigation?.entries()[index - 1]?.url : null;
  if (!previous || !openers.test(new URL(previous).pathname)) return false;
  window.history.back();
  return true;
}
