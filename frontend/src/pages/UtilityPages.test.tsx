import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import NewsPage from "./NewsPage";
import SettingsPage from "./SettingsPage";

const view = vi.hoisted(() => ({ language: "Русский", theme: "dark" }));
vi.mock("../store/uiStore", () => ({
  useUIStore: (select: (state: typeof view) => unknown) => select(view),
}));
vi.mock("../store/shellStore", () => ({
  useShellStore: () => view,
  persistPreferences: vi.fn(),
}));
vi.mock("../store/packageStore", () => ({
  usePackageStore: () => ({ state: null }),
}));

describe.each([
  {
    language: "Русский",
    empty: "Новостей пока нет",
    catalog: "Открыть каталог",
    themeLabel: "Тема приложения",
    help: "Управление приложением",
  },
  {
    language: "English",
    empty: "No news yet",
    catalog: "Browse catalog",
    themeLabel: "App theme",
    help: "App controls",
  },
])("$language", ({ language, empty, catalog, themeLabel, help }) => {
  it("shows an empty news page with a way back to the catalog", () => {
    view.language = language;
    const html = renderToStaticMarkup(<NewsPage />);
    expect(html).toContain(empty);
    expect(html).toContain(catalog);
    expect(html).toContain("UI Labs");
    expect(html).not.toMatch(/<article|Firwho|Read more/i);
  });

  it.each(["light", "dark"])(
    "keeps settings without the text preview in %s mode",
    (theme) => {
      Object.assign(view, { language, theme });
      const html = renderToStaticMarkup(<SettingsPage />);
      expect(html).toContain('id="launcher-language"');
      expect(html).toContain(`aria-label="${themeLabel}"`);
      expect(html).toContain(help);
      expect(html).not.toMatch(
        /Предпросмотр текста|Text preview|font-sample|Firwho/i,
      );
    },
  );
});
