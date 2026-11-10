// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuthenticationForm } from "./AuthenticationForm";

afterEach(cleanup);

describe("AuthenticationForm", () => {
  it("starts in sign-in mode with required email and password fields", () => {
    render(<AuthenticationForm onRegister={vi.fn()} onSignIn={vi.fn()} />);

    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeRequired();
    expect(screen.getByLabelText("Password")).toBeRequired();
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveAttribute("type", "submit");
    expect(screen.getByRole("button", { name: "Create an account" })).toBeInTheDocument();
  });

  it("switches to registration mode and requires a six-character password", () => {
    render(<AuthenticationForm onRegister={vi.fn()} onSignIn={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));

    expect(screen.getByRole("heading", { name: "Create account" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create account" })).toHaveAttribute("type", "submit");
    expect(screen.getByLabelText("Password")).toHaveAttribute("minLength", "6");
    expect(screen.getByRole("button", { name: "Sign in instead" })).toBeInTheDocument();
  });

  it("submits the trimmed email and unchanged password to sign-in", async () => {
    const onSignIn = vi.fn().mockResolvedValue(undefined);
    render(<AuthenticationForm onRegister={vi.fn()} onSignIn={onSignIn} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "  owner@example.com  " },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() =>
      expect(onSignIn).toHaveBeenCalledExactlyOnceWith("owner@example.com", "secret123"),
    );
  });

  it("submits registration through the registration callback", async () => {
    const onRegister = vi.fn().mockResolvedValue(undefined);
    render(<AuthenticationForm onRegister={onRegister} onSignIn={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "new@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() =>
      expect(onRegister).toHaveBeenCalledExactlyOnceWith("new@example.com", "secret123"),
    );
  });

  it("shows a useful authentication error when sign-in fails", async () => {
    const onSignIn = vi.fn().mockRejectedValue({ code: "auth/invalid-credential" });
    render(<AuthenticationForm onRegister={vi.fn()} onSignIn={onSignIn} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "incorrect" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email or password is incorrect.",
    );
  });

  it("clears the previous authentication error when the user edits a field", async () => {
    const onSignIn = vi.fn().mockRejectedValue({ code: "auth/invalid-credential" });
    render(<AuthenticationForm onRegister={vi.fn()} onSignIn={onSignIn} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "incorrect" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "new-password" },
    });

    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("retains the email but clears the password when switching modes", () => {
    render(<AuthenticationForm onRegister={vi.fn()} onSignIn={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));

    expect(screen.getByLabelText("Email")).toHaveValue("owner@example.com");
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("explains when the email is already registered", async () => {
    const onRegister = vi.fn().mockRejectedValue({
      code: "auth/email-already-in-use",
    });
    render(<AuthenticationForm onRegister={onRegister} onSignIn={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists. Sign in instead.",
    );
  });

  it("explains when Firebase temporarily limits authentication attempts", async () => {
    const onSignIn = vi.fn().mockRejectedValue({
      code: "auth/too-many-requests",
    });
    render(<AuthenticationForm onRegister={vi.fn()} onSignIn={onSignIn} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many attempts. Wait a little and try again.",
    );
  });

  it("prevents duplicate submissions while authentication is pending", async () => {
    let resolveSignIn: (() => void) | undefined;
    const onSignIn = vi.fn(
      () => new Promise<void>((resolve) => { resolveSignIn = resolve; }),
    );
    render(<AuthenticationForm onRegister={vi.fn()} onSignIn={onSignIn} />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "owner@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Signing in…" }));
    expect(onSignIn).toHaveBeenCalledTimes(1);

    resolveSignIn?.();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled(),
    );
  });
});
