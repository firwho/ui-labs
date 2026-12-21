import { existsSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { games } from "./mockData";
import { creators, sampleBuilds, filterBuilds } from "./storefront";

describe("creator catalog", () => {
  it("uses six distinct creators with unique build IDs", () => {
    expect(creators.map((c) => c.name)).toEqual([
      "Kush UI",
      "Rasl",
      "atrocityUI",
      "Kiratank",
      "Xerwo",
      "FirwhoUI",
    ]);
    expect(new Set(creators.map((c) => c.id)).size).toBe(6);
    expect(new Set(sampleBuilds.map((b) => b.id)).size).toBe(9);
    for (const c of creators) {
      expect(
        filterBuilds(sampleBuilds, c.name, "all").map((b) => b.id),
      ).toEqual(c.builds.map((b) => b.id));
      for (const url of Object.values(c.links))
        if (url) expect(new URL(url).protocol).toBe("https:");
    }
  });
  it("only uses creator previews when the corresponding local assets exist", () => {
    for (const [id, file] of [
      ["kush-retail", "kush-midnight.webp"],
      ["kiraui", "kiratank-ui.webp"],
      ["xerwoui", "xerwo-ui.jpg"],
      ["rasl-elvui", "rasl-elvui.jpg"],
      ["rasl-standalone", "rasl-no-elvui.jpg"],
      ["atrocity-midnight", "atrocity-midnight.webp"],
      ["atrocity-forever", "atrocity-forever.webp"],
    ]) {
      const build = sampleBuilds.find((b) => b.id === id)!;
      for (const [art, name] of [
        [build.cover, file],
        [
          build.author.avatar,
          build.author.id +
            (["kush", "kiratank"].includes(build.author.id)
              ? "-avatar.webp"
              : "-avatar.png"),
        ],
      ] as const) {
        const path = "src/assets/catalog/creators/" + name;
        expect(art.src).toBe(existsSync(path) ? "/" + path : null);
      }
    }
  });
  it("keeps local artwork separate from published packages", () => {
    for (const b of sampleBuilds) {
      expect(b.sample).toBe(true);
      expect(b.supported.map((g) => g.id)).toEqual(b.editions);
      for (const lang of ["ru", "en"] as const)
        expect(b.description[lang]).toBeTruthy();
      if (b.author.id === "ui-labs") {
        expect(b.cover.src).toBeTruthy();
        expect(b.style).toBeTruthy();
      } else {
        expect(b.style).toBeUndefined();
        expect(b.status).toBe("locked");
        for (const art of [b.cover, b.author.avatar]) {
          expect(art.caption.ru).toBe("Тестовые данные");
          expect(art.sourceUrl).toMatch(/^https:\/\//);
          if (art.src) expect(art.src).not.toMatch(/^https?:/);
        }
      }
    }
  });
  it("combines the current edition with search without guessing missing editions", () => {
    expect(filterBuilds(sampleBuilds, "  RA sl  ", "midnight")).toHaveLength(2);
    expect(
      filterBuilds(sampleBuilds, "atroc", "forever-classic").map((b) => b.id),
    ).toEqual(["atrocity-forever"]);
    expect(filterBuilds(sampleBuilds, "xerwo", "all")).toHaveLength(1);
    for (const game of games) {
      expect(filterBuilds(sampleBuilds, "xerwo", game.id)).toHaveLength(0);
      expect(filterBuilds(sampleBuilds, "FirwhoUI", game.id)).toHaveLength(2);
    }
    expect(filterBuilds(sampleBuilds, "", "all")).toEqual(sampleBuilds);
  });
});
