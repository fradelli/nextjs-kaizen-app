import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MoreActionsMenu } from "./more-actions-menu";

afterEach(cleanup);

describe("MoreActionsMenu", () => {
  it("names its trigger and offers an unavailable action as disabled with its hint", async () => {
    const activate = vi.fn();
    render(
      <MoreActionsMenu
        label="More actions: Push Workout"
        items={[
          { key: "activate", label: "Make active", onSelect: activate },
          { key: "delete", label: "Delete", destructive: true, unavailableHint: "Coming soon" },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "More actions: Push Workout" }));
    const remove = await screen.findByRole("menuitem", { name: /Delete/ });
    expect(remove).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Coming soon")).toBeVisible();
    fireEvent.click(screen.getByRole("menuitem", { name: "Make active" }));
    expect(activate).toHaveBeenCalledOnce();
  });
});
