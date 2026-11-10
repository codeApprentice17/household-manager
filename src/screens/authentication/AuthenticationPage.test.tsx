// @vitest-environment jsdom

import type { Auth } from "firebase/auth";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthenticationPage } from "./AuthenticationPage";
import { registerAccount, signIn } from "../../services/authenticationService";

vi.mock("../../services/authenticationService", () => ({
  registerAccount: vi.fn(),
  signIn: vi.fn(),
}));

const authentication = {} as Auth;

afterEach(cleanup);

describe("AuthenticationPage", () => {
  beforeEach(() => {
    vi.mocked(registerAccount).mockReset().mockResolvedValue({} as never);
    vi.mocked(signIn).mockReset().mockResolvedValue({} as never);
  });

  it("connects the sign-in form to the authentication service", async () => {
    render(<AuthenticationPage authentication={authentication} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(signIn).toHaveBeenCalledExactlyOnceWith(
        authentication,
        "owner@example.com",
        "secret123",
      ),
    );
  });

  it("connects registration mode to the authentication service", async () => {
    render(<AuthenticationPage authentication={authentication} />);

    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "new@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(registerAccount).toHaveBeenCalledExactlyOnceWith(
        authentication,
        "new@example.com",
        "secret123",
      ),
    );
  });
});
