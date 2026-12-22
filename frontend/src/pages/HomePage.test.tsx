import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi, beforeEach } from "vitest";
import {
  resetCatalog,
  setFilters,
  useCatalogStore,
} from "../store/catalogStore";
import HomePage from "./HomePage";

const view = vi.hoisted(() => ({
  language: "Русский",
  authReady: true,
  profile: { connected: false, verified: false, subscribed: false },
}));
vi.mock("../store/uiStore", () => ({
  useUIStore: (select: (state: typeof view) => unknown) => select(view),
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
  useCatalogStore.setState({ expanded: false });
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
