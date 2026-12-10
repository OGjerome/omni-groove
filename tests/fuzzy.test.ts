import { describe, expect, it } from "vitest";
import { isSameSong, normalize } from "@/lib/fuzzy";

describe("correspondance approximative", () => {
  it("normalise accents, mentions et versions", () => {
    expect(normalize("Été (feat. X) [Remastered 2011]")).toBe("ete");
    expect(normalize("Get Lucky - Radio Edit")).toBe("get lucky");
  });

  const base = { title: "Get Lucky", artist: "Daft Punk, Pharrell Williams", duration: 248 };

  it("reconnaît le même morceau malgré les variantes", () => {
    expect(isSameSong(base, { title: "Get Lucky (Radio Edit)", artist: "Daft Punk", duration: 250 })).toBe(true);
    expect(isSameSong(base, { title: "Get Lucky", artist: "Daft Punk & Pharrell Williams", duration: 0 })).toBe(true);
  });

  it("refuse un autre titre, un autre artiste ou une durée trop différente", () => {
    expect(isSameSong(base, { title: "Lose Yourself to Dance", artist: "Daft Punk", duration: 248 })).toBe(false);
    expect(isSameSong(base, { title: "Get Lucky", artist: "Cover Band", duration: 248 })).toBe(false);
    expect(isSameSong(base, { title: "Get Lucky", artist: "Daft Punk", duration: 369 })).toBe(false);
  });
});
