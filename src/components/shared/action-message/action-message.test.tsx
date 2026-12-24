import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ActionMessage } from "./action-message";

afterEach(cleanup);

describe("ActionMessage", () => {
  it("announces an error as an alert", () => {
    render(<ActionMessage tone="error">Could not save.</ActionMessage>);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not save.");
  });

  it.each(["success", "neutral"] as const)("announces a %s message as a status", (tone) => {
    render(<ActionMessage tone={tone}>Saved.</ActionMessage>);
    expect(screen.getByRole("status")).toHaveTextContent("Saved.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
