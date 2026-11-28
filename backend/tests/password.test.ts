import { describe, expect, it } from "vitest";
import { hashPassword, passwordSchema, verifyPassword } from "../src/modules/auth/password.js";

describe("politique de mot de passe", () => {
  it("rejette les mots de passe faibles", () => {
    for (const p of ["court1!A", "sansmajuscule1!", "SANSMINUSCULE1!", "SansSpecial123", "Password1!"]) {
      expect(passwordSchema.safeParse(p).success, p).toBe(false);
    }
  });
  it("accepte un mot de passe conforme", () => {
    expect(passwordSchema.safeParse("Phrase-Longue#2026").success).toBe(true);
  });
});

describe("hachage", () => {
  it("utilise argon2id et ne stocke pas le clair", async () => {
    const h = await hashPassword("Phrase-Longue#2026");
    expect(h.startsWith("$argon2id$")).toBe(true);
    expect(h).not.toContain("Phrase");
    expect(await verifyPassword(h, "Phrase-Longue#2026")).toBe(true);
    expect(await verifyPassword(h, "autre")).toBe(false);
  });
});