import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi, beforeEach } from "vitest";
import {
  resetCatalog,
  setFilters,
  useCatalogStore,
} from "../store/catalogStore";
import { sampleBuilds } from "../data/storefront";
import HomePage from "./HomePage";
import WeakAurasPage from "./WeakAurasPage";

const view = vi.hoisted(() => ({
  language: "Русский",
  authReady: true,
  selectedAuraGameId: "tbc-anniversary",
  selectAuraGame: vi.fn(),
  profile: { connected: false, verified: false, subscribed: false },
}));
vi.mock("../store/uiStore", () => ({
  useUIStore: (select?: (state: typeof view) => unknown) =>
    select ? select(view) : view,
}));
vi.mock("../store/shellStore", () => ({ useShellStore: vi.fn() }));
vi.mock("../store/packageStore", () => ({
  usePackageStore: (select: (s: { packages: []; state: null }) => unknown) =>
    select({ packages: [], state: null }),
}));
vi.mock("../components/PackageInstaller", () => ({
  default: () => null,
  CatalogNotice: () => null,
  InstallActivity: () => null,
  usePackageCatalog: () => undefined,
}));
// Zustand's server snapshot is fixed at creation. Render the current client
// snapshot while exercising the actual store actions and selectors.
vi.mock(import("../store/catalogStore"), async (original) => {
  const actual = await original();
  const store = actual.useCatalogStore;
  type State = ReturnType<typeof store.getState>;
  const read = (select?: (s: State) => unknown) =>
    select ? select(store.getState()) : store.getState();
  return {
    ...actual,
    useCatalogStore: Object.assign(read, store) as typeof store,
  };
});
beforeEach(() => {
  resetCatalog();
  useCatalogStore.setState({ expanded: false, liveBuilds: null });
});
it.each(["Русский", "English"])(
  "renders removable selections, count and empty state in %s",
  (language) => {
    view.language = language;
    const ru = language === "Русский";
    useCatalogStore.setState({
      expanded: true,
      edition: "midnight",
      query: "Rasl",
    });
    setFilters({
      creators: ["Rasl", "Kiratank"],
      classId: "Priest",
      spec: "Holy",
      addons: { ElvUI: "exclude" },
    });
    const html = renderToStaticMarkup(<HomePage />);
    expect(html).toContain(ru ? "Найдено 1 из 9" : "Found 1 of 9");
    expect(html).toContain(
      ru ? "Убрать Не использует · ElvUI" : "Remove Does not use · ElvUI",
    );
    expect(html).toContain(ru ? "Убрать Kiratank" : "Remove Kiratank");
    expect(html).toContain("Rasl UI · No ElvUI");
    expect(html).toContain(
      ru ? "Скрыть<b>2</b>" : "Show less<b>2</b>",
    );
    expect(html).toContain(ru ? "Сортировка" : "Sort");
    expect(html).toContain(ru ? "Установщик в игре" : "In-game installer");
    setFilters({ resolution: "4K" });
    useCatalogStore.setState({ expanded: false });
    const empty = renderToStaticMarkup(<HomePage />);
    expect(empty).toContain(
      ru ? "Ещё фильтры<b>3</b>" : "More filters<b>3</b>",
    );
    expect(empty).toContain(ru ? "Сборки не найдены" : "No builds found");
    expect(empty).toContain(ru ? "Сбросить всё" : "Reset all");
  },
);

it("excludes aura builds from UI Packs catalog and shows them in WeakAuras catalog", () => {
  const editionId = sampleBuilds[0].supported[0].id;
  view.selectedAuraGameId = editionId;
  const uiPack = { ...sampleBuilds[0], id: "live-ui", name: "Live UI Pack", kind: "ui" as const };
  const auraPack = { ...sampleBuilds[0], id: "live-aura", name: "Live Warlock Auras", kind: "aura" as const };
  useCatalogStore.setState({ liveBuilds: [uiPack, auraPack] });
  view.language = "Русский";
  const homeHtml = renderToStaticMarkup(<HomePage />);
  expect(homeHtml).toContain("Live UI Pack");
  expect(homeHtml).not.toContain("Live Warlock Auras");
  expect(homeHtml).not.toContain("catalog-tools");
  const auraHtml = renderToStaticMarkup(<WeakAurasPage />);
  expect(auraHtml).toContain("Live Warlock Auras");
  expect(auraHtml).not.toContain("Live UI Pack");
});

it.each(["Русский", "English"])(
  "renders modern WeakAuras / CDM workbench in %s",
  (language) => {
    view.language = language;
    const ru = language === "Русский";
    view.selectedAuraGameId = "wrath-classic";
    const wotlkHtml = renderToStaticMarkup(<WeakAurasPage />);
    expect(wotlkHtml).not.toContain("<h1");
    expect(wotlkHtml).toContain("wa-editions");
    expect(wotlkHtml).toContain('data-class="Warlock"');
    expect(wotlkHtml).toContain("wa-stage");
    expect(wotlkHtml).toContain(ru ? "Как импортировать" : "How to import");
    expect(wotlkHtml).toContain("/wa");
    expect(wotlkHtml).toContain("WeakAuras");

    view.selectedAuraGameId = "midnight";
    const midnightHtml = renderToStaticMarkup(<WeakAurasPage />);
    expect(midnightHtml).not.toContain("<h1");
    expect(midnightHtml).toContain("CDM");
    expect(midnightHtml).toContain(
      ru ? "CDM-импорт готовится" : "CDM imports coming soon",
    );
    expect(midnightHtml).not.toContain(
      ru ? "Как импортировать" : "How to import",
    );
  },
);
