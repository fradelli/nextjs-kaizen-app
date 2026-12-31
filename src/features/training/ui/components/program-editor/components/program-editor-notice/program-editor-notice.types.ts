export type ProgramEditorNoticeState =
  | { kind: "saved" }
  | { kind: "conflict" }
  | { kind: "invalid"; count: number }
  | { kind: "locked" }
  | { kind: "error" }
  | { kind: "draft"; stale: boolean }
  | null;

export type ProgramEditorNoticeProps = Readonly<{
  notice: ProgramEditorNoticeState;
  onRestore: () => void;
  onDiscard: () => void;
  onReview: () => void;
}>;
