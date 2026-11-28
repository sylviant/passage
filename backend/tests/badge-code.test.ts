import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { creneauValidePour, genererCode, lireCode } from "../src/modules/badges/badge-code.js";

describe("code de badge", () => {
  const badge = randomUUID();

  it("un code généré est relu avec le bon badge", () => {
    expect(lireCode(genererCode(badge).code)?.badgeId).toBe(badge);
  });

  it("rejette une signature modifiée", () => {
    const { code } = genererCode(badge);
    const faux = code.slice(0, -1) + (code.endsWith("A") ? "B" : "A");
    expect(lireCode(faux)).toBeNull();
  });

  it("rejette un code recopié avec un autre badge ou un autre créneau", () => {
    const parties = genererCode(badge).code.split(".");
    expect(lireCode([parties[0], randomUUID(), parties[2], parties[3]].join("."))).toBeNull();
    expect(lireCode([parties[0], parties[1], String(Number(parties[2]) + 1), parties[3]].join("."))).toBeNull();
  });

  it("n'accepte un code que dans sa fenêtre de validité", () => {
    const t = new Date("2026-11-28T10:00:00Z");
    const lu = lireCode(genererCode(badge, t).code)!;
    expect(creneauValidePour(lu.creneau, t)).toBe(true);
    expect(creneauValidePour(lu.creneau, new Date(t.getTime() + 5 * 60_000))).toBe(false);
  });
});