import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { sampleBuilds } from "../data/storefront";
import BuildPage from "./BuildPage";

const view = vi.hoisted(() => ({
  index: 0,
  edition: "all",
  language: "Русский",
  custom: null as Record<string, unknown> | null,
}));
vi.mock("../store/catalogStore", () => ({
  useCatalogStore: (select?: (s: unknown) => unknown) => {
    const store = {
      source: "home",
      selected: view.custom ?? sampleBuilds[view.index],
      edition: view.edition,
    };
    return select ? select(store) : store;
  },
}));
vi.mock("../store/uiStore", () => ({
  useUIStore: (select: (s: { language: string }) => unknown) => select(view),
}));
const pkgState = vi.hoisted(() => ({
  pendingInstall: "",
  installV1: vi.fn(),
  copyAura: vi.fn(),
  copying: "",
  copied: "",
  poll: vi.fn(),
  state: {
    folders: {} as Record<string, string>,
    installed: [] as Array<{
      folder: string;
      package: { id: string; gameId: string; version: string };
    }>,
    task: null as null | { phase: string },
  },
}));
vi.mock("../store/packageStore", () => ({
  taskActive: (phase?: string) =>
    !!phase && !["completed", "error", "cancelled"].includes(phase),
  usePackageStore: (select: (s: typeof pkgState) => unknown) => select(pkgState),
}));
vi.mock("../store/shellStore", () => ({ useShellStore: vi.fn() }));
vi.mock("../platform/desktop", () => ({
  nativeAvailable: () => false,
  ChoosePackageGameFolder: vi.fn(),
  InstallV1Package: vi.fn(),
}));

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
            expect(html).not.toContain("build-shot");
          }
        } else {
          expect(html).toContain('class="build-primary"');
          expect(html).toContain(lang === "ru" ? "Папка игры" : "Game folder");
        }
        expect(html).not.toContain(
          lang === "ru" ? "Классовые ауры" : "Class auras",
        );
        expect(html).not.toContain(
          lang === "ru" ? "<h2>Скриншот</h2>" : "<h2>Screenshot</h2>",
        );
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
      expect(html).not.toContain("build-shot");
      expect(html).toContain("https://boosty.to/rasl");
    } finally {
      cover.src = original;
    }
  });
  it("uses the edition selected in the catalog", () => {
    view.custom = null;
    view.index = sampleBuilds.findIndex((b) => b.supported.length > 1);
    const game = sampleBuilds[view.index].supported[1];
    view.edition = game.id;
    expect(renderToStaticMarkup(<BuildPage />)).toContain(
      game.title + " · DPS Color",
    );
  });
  it("renders live installer for published v1 builds", () => {
    const base = sampleBuilds[0];
    view.language = "Русский";
    view.edition = "all";
    view.custom = {
      ...base,
      sample: false,
      version: "1.0.0",
      releases: [{ id: "v1", gameId: base.game.id, version: "1.0.0" }],
    };
    try {
      const html = renderToStaticMarkup(<BuildPage />);
      expect(html).toContain("Живой каталог");
      expect(html).toContain("v1.0.0");
      expect(html).not.toContain("Предпросмотр без записи файлов");
      expect(html).not.toContain("disabled=");
    } finally {
      view.custom = null;
    }
  });
  it("does not offer an archive from another WoW edition", () => {
    const base = sampleBuilds.find((b) => b.supported.length > 1)!;
    view.edition = base.supported[1].id;
    view.language = "Русский";
    view.custom = {
      ...base,
      sample: false,
      version: "9.9.9",
      releases: [{ id: "a", gameId: base.supported[0].id, version: "9.9.9" }],
    };
    try {
      const html = renderToStaticMarkup(<BuildPage />);
      expect(html).toContain("Для выбранной версии WoW пока нет");
      expect(html).toContain("disabled=");
      expect(html).not.toContain("v9.9.9");
    } finally {
      view.custom = null;
      view.edition = "all";
    }
  });
  it("disables live install when no release is published yet", () => {
    const base = sampleBuilds[0];
    view.language = "Русский";
    view.edition = "all";
    view.custom = { ...base, sample: false, version: undefined };
    try {
      const html = renderToStaticMarkup(<BuildPage />);
      expect(html).toContain("Живой каталог");
      expect(html).toContain("Версия ещё не опубликована");
      expect(html).toContain("disabled=");
    } finally {
      view.custom = null;
    }
  });
  it("hides game folder and shows copy button for downloaded live aura packs", () => {
    const base = sampleBuilds[0];
    view.language = "Русский";
    view.edition = "all";
    pkgState.state.installed = [
      {
        folder: "",
        package: { id: base.id, gameId: base.game.id, version: "1.0.0" },
      },
    ];
    view.custom = {
      ...base,
      kind: "aura",
      sample: false,
      version: "1.0.0",
      releases: [{ id: "a1", gameId: base.game.id, version: "1.0.0" }],
    };
    try {
      const html = renderToStaticMarkup(<BuildPage />);
      expect(html).not.toContain("Папка игры");
      expect(html).toContain("Копировать строку");
      expect(html).toContain("Загружено v1.0.0");
    } finally {
      view.custom = null;
      pkgState.state.installed = [];
    }
  });
});
