import { beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_AFTER_LOGIN,
  rememberPostLoginRedirect,
  safeRedirectPath,
  takePostLoginRedirect,
} from "./redirect";

describe("safeRedirectPath", () => {
  it("defaults to the dashboard", () => {
    expect(safeRedirectPath(null)).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeRedirectPath("")).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("keeps internal paths with their query string", () => {
    expect(safeRedirectPath("/bills/new?month=9")).toBe("/bills/new?month=9");
    expect(safeRedirectPath("/receipt/abc")).toBe("/receipt/abc");
  });

  it("rejects external and protocol-relative URLs", () => {
    expect(safeRedirectPath("https://example.com")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeRedirectPath("//example.com/steal")).toBe(DEFAULT_AFTER_LOGIN);
    expect(safeRedirectPath("/\\example.com")).toBe(DEFAULT_AFTER_LOGIN);
  });
});

describe("rememberPostLoginRedirect", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("round-trips the page the visitor wanted", () => {
    rememberPostLoginRedirect("/settings");
    expect(takePostLoginRedirect()).toBe("/settings");
  });

  it("clears the stored page after reading it once", () => {
    rememberPostLoginRedirect("/settings");
    expect(takePostLoginRedirect()).toBe("/settings");
    expect(takePostLoginRedirect()).toBe(DEFAULT_AFTER_LOGIN);
  });

  it("never stores an external URL", () => {
    rememberPostLoginRedirect("https://example.com");
    expect(sessionStorage.getItem("postLoginRedirect")).toBeNull();
    expect(takePostLoginRedirect()).toBe(DEFAULT_AFTER_LOGIN);
  });
});
