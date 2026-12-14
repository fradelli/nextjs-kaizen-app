export const editableTextStyles = {
  // Above any link that covers the surrounding card, so editing never follows the link.
  field: "relative z-10 inline-grid max-w-full min-w-0 gap-1",
  // Plain text, not a box: no border, background, or padding, and as wide as its text.
  input:
    "fd-focus-managed m-0 max-w-full min-w-[2ch] border-0 bg-transparent p-0 text-inherit caret-current outline-none placeholder:text-muted-foreground [font:inherit] [letter-spacing:inherit] [field-sizing:content] not-supports-[field-sizing:content]:w-full",
  error: "fd-text-interface font-normal text-status-destructive",
  pencil: "relative z-10",
} as const;
