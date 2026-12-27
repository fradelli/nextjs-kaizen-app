import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Marker } from "./marker";

afterEach(cleanup);

describe("Marker", () => {
  it("is decorative and keeps one size for both tones", () => {
    const { container } = render(
      <>
        <Marker>A</Marker>
        <Marker tone="neutral">B</Marker>
      </>,
    );
    const [accent, neutral] = Array.from(container.querySelectorAll("span"));
    expect(accent).toHaveAttribute("aria-hidden", "true");
    expect(accent?.className).toContain("size-10");
    expect(accent?.className).toContain("bg-surface-interactive");
    expect(accent?.className).toContain("text-foreground");
    expect(neutral?.className).toContain("size-10");
    expect(neutral?.className).toContain("bg-surface-elevated");
  });
});
