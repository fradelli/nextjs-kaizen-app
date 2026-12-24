import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ConfirmDialog } from "./confirm-dialog";

afterEach(cleanup);

describe("ConfirmDialog", () => {
  it("shows the safe answer first and leaves closing after a confirmation to the caller", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(
      <ConfirmDialog
        title="Remove lunch?"
        description="It applies after saving."
        confirmLabel="Remove"
        cancelLabel="Cancel"
        onConfirm={onConfirm}
        onClose={onClose}
      />,
    );
    const dialog = within(screen.getByRole("dialog", { name: "Remove lunch?" }));
    expect(dialog.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Cancel",
      expect.stringContaining("Remove"),
    ]);
    fireEvent.click(dialog.getByRole("button", { name: "Remove" }));
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows a notice with a single close button", () => {
    render(<ConfirmDialog title="Add a meal first" cancelLabel="Close" onClose={vi.fn()} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("starts a dangerous question on the safe answer", async () => {
    render(
      <ConfirmDialog
        title="Delete?"
        confirmLabel="Delete"
        cancelLabel="Keep"
        tone="danger"
        onClose={vi.fn()}
      >
        <input aria-label="Reason" />
      </ConfirmDialog>,
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "Keep" })).toHaveFocus());
  });

  it("does not close or repeat while pending", () => {
    const onClose = vi.fn();
    render(
      <ConfirmDialog
        title="Delete?"
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        cancelLabel="Keep"
        pending
        onClose={onClose}
      />,
    );
    expect(screen.getByRole("button", { name: "Keep" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Deleting…" })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("submits its fields and shows the error", async () => {
    const action = vi.fn();
    render(
      <ConfirmDialog
        title="Start?"
        confirmLabel="Start"
        cancelLabel="Cancel"
        error="Could not start."
        form={{ action }}
        onClose={vi.fn()}
      >
        <input type="hidden" name="sessionId" value="a" />
      </ConfirmDialog>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Could not start.");
    fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);
    await waitFor(() => expect(action).toHaveBeenCalledOnce());
    expect((action.mock.calls[0]![0] as FormData).get("sessionId")).toBe("a");
  });
});
