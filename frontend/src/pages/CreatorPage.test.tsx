import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { creators, sampleBuilds, type Creator } from "../data/storefront";
import { CreatorProfile, CreatorFavorite } from "./CreatorPage";

import {
  useCatalogStore,
  openCreator,
  backFromCreator,
  selectCreator,
} from "../store/catalogStore";
import { ExternalLink } from "../components/ExternalLink";

const view = vi.hoisted(() => ({
  language: "Русский",
  native: false,
  open: vi.fn(async () => {}),
  favoriteCreators: null as string[] | null,
  setFavoriteCreators: (names: string[]) => {
    view.favoriteCreators = names;
  },
}));
vi.mock("../store/uiStore", () => ({
  useUIStore: (select: (state: typeof view) => unknown) => select(view),
}));
vi.mock("../store/shellStore", () => ({
  useShellStore: (select: (state: typeof view) => unknown) => select(view),
}));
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
vi.mock("../platform/desktop", () => ({ nativeAvailable: () => view.native }));
vi.mock("@tauri-apps/plugin-opener", () => ({ openUrl: view.open }));
const render = (author: Creator) =>
  renderToStaticMarkup(<CreatorProfile author={author} />);
it("hides empty sections and shows an empty build list", () => {
  const html = render({
    ...creators[0],
    id: "empty",
    name: "Empty",
    builds: [],
    addons: [],
    access: { ru: "", en: "" },
    price: null,
    socials: {},
    about: undefined,
    description: undefined,
  });
  expect(html).toContain("пока нет сборок");
  expect(html).not.toMatch(/О креаторе|Ссылки|Что внутри|<a /);
});
it("renders all nine platforms and external browser attributes", () => {
  const socials = {
    ...creators[0].socials,
    boosty: "https://boosty.to/example",
  };
  expect(Object.keys(socials)).toHaveLength(9);
  const html = render({ ...creators[0], socials });
  for (const url of Object.values(socials))
    expect(html).toContain(
      'href="' + url + '" target="_blank" rel="noopener noreferrer"',
    );
  expect(html).toContain("Тестовые данные");
});
it("renders only supplied public HTTPS links", () => {
  const html = render({
    ...creators[1],
    socials: {
      website: null,
      x: "javascript:alert(1)",
      twitch: "https://twitch.tv/rasl",
    },
  });
  expect(html).toContain("Twitch");
  const links = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(
    (match) => match[1],
  );
  expect(new Set(links)).toEqual(new Set(["https://twitch.tv/rasl"]));
});
it("delegates desktop URLs to the system opener only in Tauri", () => {
  const url = "https://kush-ui.com/";
  const link = ExternalLink({
    url,
    ru: true,
    className: "creator-link",
    children: "Website",
  });
  const preventDefault = vi.fn();
  link.props.onClick({ preventDefault });
  expect(view.open).not.toHaveBeenCalled();
  view.native = true;
  link.props.onClick({ preventDefault });
  expect(preventDefault).toHaveBeenCalledTimes(1);
  expect(view.open).toHaveBeenCalledWith(url);
  view.native = false;
});
it("removes and restores a favorite through the shared sidebar action", () => {
  const author = creators[0];

  expect(render(author)).toContain("Убрать из избранного");
  CreatorFavorite({ author, ru: true }).props.onClick();
  expect(render(author)).toContain("Добавить в избранное");
  CreatorFavorite({ author, ru: true }).props.onClick();
  expect(render(author)).toContain("Убрать из избранного");
});
it("restores nested authors, the original build and catalog position", () => {
  const [first, second] = creators;
  const selected = sampleBuilds[0];
  useCatalogStore.setState({ source: "myBuilds", selected, scrollTop: 82 });
  expect(openCreator(first.id, "build", 70)).toBe("creator");
  useCatalogStore.setState({
    source: "creator",
    selected: sampleBuilds[1],
    scrollTop: 92,
  });
  openCreator(second.id, "build");
  expect(backFromCreator()).toBe("build");
  expect(useCatalogStore.getState()).toMatchObject({
    source: "creator",
    creatorId: first.id,
    scrollTop: 92,
  });
  expect(backFromCreator()).toBe("build");
  expect(useCatalogStore.getState()).toMatchObject({
    selected,
    source: "myBuilds",
    scrollTop: 82,
    restorePosition: 70,
  });
  openCreator(first.id, "home", 118);
  openCreator(second.id, "creator", 14);
  expect(backFromCreator()).toBe("creator");
  expect(backFromCreator()).toBe("home");
  expect(useCatalogStore.getState().restorePosition).toBe(118);
  selectCreator(second.name);
  expect(useCatalogStore.getState().filters.creators).toEqual([second.name]);
});
it("shows each creator’s own catalog cards in English", () => {
  view.language = "English";
  for (const author of creators) {
    const html = render(author);
    expect(html).toContain("All builds in catalog");
    expect(html.match(/class="build-tile"/g)).toHaveLength(
      author.builds.length,
    );
    for (const build of author.builds) expect(html).toContain(build.name);
  }
});
