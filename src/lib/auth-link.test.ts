import { describe, expect, it } from "vitest";

import { authLinkError } from "./auth-link";

describe("authLinkError", () => {
  it("returns null for a clean callback", () => {
    expect(authLinkError("", "")).toBeNull();
    expect(authLinkError("?code=abc", "#access_token=token&type=recovery")).toBeNull();
  });

  it("reads errors from the query string", () => {
    expect(authLinkError("?error=access_denied", "")).toBe(
      "Sign-in was cancelled before it finished.",
    );
  });

  it("reads errors from the URL hash and decodes them", () => {
    expect(
      authLinkError(
        "",
        "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired",
      ),
    ).toBe("This link has expired or was already used. Request a new one.");
  });

  it("falls back to the provider description", () => {
    expect(authLinkError("", "#error=server_error&error_description=Something+broke")).toBe(
      "Something broke",
    );
  });
});
