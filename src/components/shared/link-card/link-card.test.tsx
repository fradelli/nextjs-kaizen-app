import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LinkCard } from "./link-card";

afterEach(cleanup);

describe("LinkCard", () => {
  it("opens its page from the title link, with no chevron, and keeps the menu outside the link", () => {
    const { container } = render(
      <LinkCard
        href="/programs/1"
        title="Push Workout"
        marker={<span>A</span>}
        description="6 exercises"
        menu={<button type="button">More actions</button>}
      />,
    );
    expect(screen.getByRole("link", { name: "Push Workout" })).toHaveAttribute(
      "href",
      "/programs/1",
    );
    expect(screen.getByRole("link").contains(screen.getByRole("button"))).toBe(false);
    expect(container.querySelector('[data-slot="card"]')).toHaveAttribute("data-surface", "solid");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("shows the placeholder, quieter, while the title is empty", () => {
    render(
      <LinkCard
        href="/programs/1"
        title={null}
        editTitle={{
          onSave: async () => null,
          label: "Plan name",
          editLabel: () => "Rename",
          placeholder: "Unnamed plan",
        }}
        marker={null}
        description="3 workouts"
      />,
    );
    expect(screen.getByRole("link", { name: "Unnamed plan" }).className).toContain(
      "text-muted-foreground",
    );
    expect(screen.getByRole("button", { name: "Rename" })).toBeVisible();
  });
});
