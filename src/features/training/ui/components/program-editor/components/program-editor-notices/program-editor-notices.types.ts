import type { ProgramDraft } from "@/features/training/ui/hooks/use-program-draft/use-program-draft";

export type ProgramEditorNoticesProps = Readonly<{
  program: ProgramDraft;
  /** The screen itself is where the running workout resumes. */
  hideResume?: boolean;
}>;
