import { describe, expect, it } from "vitest";
import { auraClasses } from "./auraClasses";
import { classIcon } from "./classIcons";

describe("supplied class and specialization artwork", () => {
  it("resolves every class and supported DPS specialization to a local PNG", () => {
    expect(auraClasses).toHaveLength(13);
    const specializations = auraClasses.flatMap((entry) => entry.specs);
    expect(specializations).toHaveLength(27);
    for (const entry of auraClasses) {
      expect(classIcon(entry.id), entry.id).toMatch(/\.png(?:\?|$)/);
      for (const specialization of entry.specs) {
        expect(
          specialization.icon,
          `${entry.id}/${specialization.name}`,
        ).toMatch(/\.png(?:\?|$)/);
      }
    }
    expect(new Set(specializations.map((entry) => entry.icon)).size).toBe(27);
  });
});
