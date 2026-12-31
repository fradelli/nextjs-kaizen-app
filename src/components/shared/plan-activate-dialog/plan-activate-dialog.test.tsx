import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "../../../../tests/support/render-localized";
import { PlanActivateDialog } from "./plan-activate-dialog";

const navigation = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));

const onClose = vi.fn();
const show = (activate: () => Promise<string | null>, replacing: { name: string } | null = null) =>
  render(
    <PlanActivateDialog
      plan={{ name: "Semana" }}
      replacing={replacing}
      note="Os registros continuam."
      activate={activate}
      restoreFocusRef={{ current: null }}
      onClose={onClose}
    />,
  );

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("PlanActivateDialog", () => {
  it("names the plan that stops being active and refreshes after activating", async () => {
    show(async () => null, { name: "Antigo" });
    expect(
      screen.getByRole("dialog", { name: "Tornar “Semana” o programa principal?" }),
    ).toBeVisible();
    expect(screen.getByText("“Antigo” deixa de ser o programa principal.")).toBeVisible();
    expect(screen.getByText("Os registros continuam.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Definir como principal" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(navigation.refresh).toHaveBeenCalledOnce();
  });

  it("stays open with the message of a failure, returned or thrown", async () => {
    const activate = vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValueOnce("Este programa não existe mais.")
      .mockRejectedValueOnce(new Error("offline"));
    show(activate);
    fireEvent.click(screen.getByRole("button", { name: "Definir como principal" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Este programa não existe mais.");
    fireEvent.click(await screen.findByRole("button", { name: "Definir como principal" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Não foi possível definir o programa como principal.",
      ),
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(navigation.refresh).not.toHaveBeenCalled();
  });
});
