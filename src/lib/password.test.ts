import { describe, expect, it } from "vitest";

import { validateNewPassword } from "./password";

describe("validateNewPassword", () => {
  it("requires a password", () => {
    expect(validateNewPassword("", "")).toBe("Enter a new password");
  });

  it("rejects short passwords", () => {
    expect(validateNewPassword("12345", "12345")).toBe("Password must be at least 6 characters");
  });

  it("rejects mismatched confirmation", () => {
    expect(validateNewPassword("secret123", "secret124")).toBe("Passwords do not match");
  });

  it("accepts a matching password of the minimum length", () => {
    expect(validateNewPassword("secret", "secret")).toBeNull();
  });
});
