import { beforeAll, describe, expect, it } from "vitest";
import { decrypt, encrypt, encryptOrNull } from "@/lib/crypto";

describe("chiffrement des tokens", () => {
  beforeAll(() => {
    process.env.TOKEN_ENCRYPTION_KEY = "cle-de-test-suffisamment-longue";
  });

  it("chiffre puis déchiffre", () => {
    const c = encrypt("token-secret");
    expect(c).not.toContain("token-secret");
    expect(c.startsWith("v1:")).toBe(true);
    expect(decrypt(c)).toBe("token-secret");
  });

  it("produit un chiffré différent à chaque appel (IV aléatoire)", () => {
    expect(encrypt("x")).not.toBe(encrypt("x"));
  });

  it("détecte une altération", () => {
    const parts = encrypt("token").split(":");
    parts[3] = Buffer.from("autre").toString("base64url");
    expect(() => decrypt(parts.join(":"))).toThrow();
  });

  it("ne stocke rien sans clé", () => {
    const key = process.env.TOKEN_ENCRYPTION_KEY;
    delete process.env.TOKEN_ENCRYPTION_KEY;
    expect(encryptOrNull("token")).toBeNull();
    process.env.TOKEN_ENCRYPTION_KEY = key;
  });
});
