// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

function HarnessProbe() {
  return <h1>React component testing is ready.</h1>;
}

describe("React component test harness", () => {
  it("renders a component and queries it by its accessible role", () => {
    render(<HarnessProbe />);

    expect(
      screen.getByRole("heading", {
        name: "React component testing is ready.",
      }),
    ).toBeInTheDocument();
  });
});
