import { describe, expect, it } from "vitest";
import { formatDuration, parseDuration } from "@/lib/format";

describe("durées", () => {
  it("formate des millisecondes en m:ss", () => {
    expect(formatDuration(215_000)).toBe("3:35");
    expect(formatDuration(5_000)).toBe("0:05");
  });
  it("convertit m:ss et h:mm:ss en secondes", () => {
    expect(parseDuration("3:35")).toBe(215);
    expect(parseDuration("1:00:01")).toBe(3601);
    expect(parseDuration(42)).toBe(42);
    expect(parseDuration("abc")).toBe(0);
    expect(parseDuration(undefined)).toBe(0);
  });
});
