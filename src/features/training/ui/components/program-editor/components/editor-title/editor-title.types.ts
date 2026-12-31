export type EditorTitleProps = Readonly<{
  value: string;
  /** Shown while there is no name. */
  untitled: string;
  /** Names the field while editing, such as "Nome do treino". */
  label: string;
  maxLength: number;
  /** A workout is running: the title shows without its pencil. */
  locked: boolean;
  initiallyEditing?: boolean;
  onChange: (value: string) => void;
}>;
