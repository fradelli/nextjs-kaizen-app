export type UnsavedChangesDialogProps = Readonly<{
  /** Says what is lost without a save. */
  description: string;
  pending?: boolean;
  /** The caller closes the dialog once the save ends. */
  onSave: () => void;
  onDiscard: () => void;
  onKeepEditing: () => void;
}>;
