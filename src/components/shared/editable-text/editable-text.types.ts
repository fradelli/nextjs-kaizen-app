import type { ReactNode } from "react";

/** Saves the new text, already trimmed with inner spaces collapsed; resolves to an error to show, or `null`. */
export type EditableTextSave = (value: string) => Promise<string | null>;

export type EditableTextProps = Readonly<{
  /** Shows the same text without the pencil. */
  readOnly?: boolean;
  /** Keeps the pencil in its place, but unavailable. */
  disabled?: boolean;
  /** Opens already editable, for something just created with a suggested name. */
  initiallyEditing?: boolean;
  /** The text now; `null` when there is none yet. */
  value: string | null;
  /** How the text shows when it is not being edited; it receives the text to show. */
  children: (value: string | null) => ReactNode;
  onSave: EditableTextSave;
  /** Names the text, for the field: "Nome do programa". */
  label: string;
  /** Names the pencil from the text shown now: "Renomear Treino 2". */
  editLabel: (value: string | null) => string;
  /** Shown faded while the field is empty. */
  placeholder?: string;
  maxLength?: number;
  /**
   * The text style of the shown text, when the field cannot inherit it from its parent, such as
   * a heading the field replaces.
   */
  textClassName?: string;
}>;
