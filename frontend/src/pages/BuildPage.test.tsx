import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { sampleBuilds } from "../data/storefront";
import BuildPage from "./BuildPage";

const view = vi.hoisted(() => ({
  index: 0,
  edition: "all",
  language: "Русский",
}));
vi.mock("../store/catalogStore", () => ({
  useCatalogStore: (select?: (s: unknown) => unknown) => {
    const store = {
      source: "home",
      selected: sampleBuilds[view.index],
      edition: view.edition,
    };
    return select ? select(store) : store;
  },
}));
vi.mock("../store/uiStore", () => ({
  useUIStore: (select: (s: { language: string }) => unknown) => select(view),
}));
vi.mock("../store/shellStore", () => ({ useShellStore: vi.fn() }));
vi.mock("../platform/desktop", () => ({ nativeAvailable: () => false }));

describe("build page", () => {
  it.each(["ru", "en"] as const)(
    "renders each sample and its access state in %s",
    (lang) => {
      view.language = lang === "ru" ? "Русский" : "English";
      view.edition = "all";
      for (const [index, build] of sampleBuilds.entries()) {
        view.index = index;
        const html = renderToStaticMarkup(<BuildPage />);
        expect(html).toContain(build.name);
        expect(html).toContain(build.creator);
        expect(html).toContain(build.description[lang]);
        for (const game of build.supported) expect(html).toContain(game.title);
        expect(html).toContain(lang === "ru" ? "Тестовые данные" : "Test data");
        for (const url of Object.values(build.author.links))
          if (url) expect(html).toContain('href="' + url + '"');
        if (!build.author.links.discord)
          expect(html).toContain(lang === "ru" ? "Скоро" : "Coming soon");
        if (build.status === "locked") {
          expect(html).not.toContain('class="build-primary"');
          expect(html).not.toContain("DPS Color");
          expect(html).not.toContain("DPS Dark");
          if (!build.cover.src) {
            expect(html).toContain("creator-monogram");
            expect(html).not.toContain('class="build-shot"');
          }
        } else {
          expect(html).toContain('class="build-primary"');
          expect(html).toContain(lang === "ru" ? "Папка игры" : "Game folder");
        }
      }
    },
  );
  it("renders a neutral fallback when a local preview file is missing", () => {
    view.index = sampleBuilds.findIndex((b) => b.id === "rasl-elvui");
    const cover = sampleBuilds[view.index].cover;
    const original = cover.src;
    try {
      cover.src = null;
      const html = renderToStaticMarkup(<BuildPage />);
      expect(html).toContain("creator-monogram");
      expect(html).not.toContain('class="build-shot"');
      expect(html).toContain("https://boosty.to/rasl");
    } finally {
      cover.src = original;
    }
  });
  it("uses the edition selected in the catalog", () => {
    view.index = sampleBuilds.findIndex((b) => b.supported.length > 1);
    const game = sampleBuilds[view.index].supported[1];
    view.edition = game.id;
    expect(renderToStaticMarkup(<BuildPage />)).toContain(
      game.title + " · DPS Color",
    );
  });
});
