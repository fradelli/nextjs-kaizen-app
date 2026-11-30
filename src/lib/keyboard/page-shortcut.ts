const localTargets =
  'input, textarea, select, [contenteditable], dialog, [role="dialog"], [role="menu"]';

/** Keys typed in a field, dialog or menu belong to it, not to the page. */
export function isPageShortcut(event: KeyboardEvent) {
  if (event.defaultPrevented || event.repeat) return false;
  return !(event.target instanceof Element && event.target.closest(localTargets));
}
