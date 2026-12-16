import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TrainingDuration } from "./training-duration";
import { formatTrainingDuration } from "./training-duration.utils";

afterEach(cleanup);

describe("TrainingDuration", () => {
  it("shows hours, minutes, and seconds with fixed-width digits under its label", () => {
    render(<TrainingDuration seconds={3725} label="Active time" />);
    const clock = screen.getByLabelText("Active time");
    expect(clock).toHaveTextContent("01:02:05");
    expect(clock.className).toContain("tabular-nums");
  });

  it("pads every part to two digits", () => {
    expect(formatTrainingDuration(0)).toBe("00:00:00");
    expect(formatTrainingDuration(59)).toBe("00:00:59");
  });
});
