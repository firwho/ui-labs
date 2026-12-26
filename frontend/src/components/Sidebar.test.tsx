import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { TooltipProvider } from "./ui";
import Sidebar from "./Sidebar";
import TopNav from "./TopNav";
import MyBuildsPage from "../pages/MyBuildsPage";
import DownloadsPage from "../pages/DownloadsPage";
import { pageShortcuts } from "../lib/shortcuts";

const view = vi.hoisted(() => ({
  activePage: "home",
  language: "Русский",
  authReady: true,
  profile: { verified: false, subscribed: false, connected: false },
  sidebarCollapsed: false,
  resolvedTheme: "dark",
  source: "home",
  query: "",
  edition: "all",
  phase: "",
}));
vi.mock("../lib/devAccess", () => ({ devPageAccess: true }));
vi.mock("../store/uiStore", () => ({
  useUIStore: (select?: (s: typeof view) => unknown) =>
    select ? select(view) : view,
}));
vi.mock("../store/catalogStore", () => ({
  useCatalogStore: (select: (s: typeof view) => unknown) => select(view),
}));
vi.mock("../store/shellStore", () => ({
  useShellStore: (select: (s: typeof view) => unknown) => select(view),
}));
vi.mock("../store/packageStore", () => {
  const store = {
    packages: [
      {
        id: "one",
        sha256: "a".repeat(64),
        gameId: "midnight",
        kind: "ui",
        variant: "dark",
        name: "Published UI",
        version: "1",
      },
      {
        id: "two",
        sha256: "b".repeat(64),
        gameId: "midnight",
        kind: "ui",
        variant: "dark",
        name: "Second UI",
        version: "2",
      },
    ],
    ready: true,
    configured: true,
    state: {
      get task() {
        return view.phase
          ? {
              phase: view.phase,
              packageId: "one",
              name: "Published UI",
              total: 80,
              received: 20,
            }
          : undefined;
      },
      folders: { midnight: "wow" },
      installed: [
        { package: { id: "two", sha256: "c".repeat(64) }, folder: "wow" },
      ],
    },
  };
  return {
    usePackageStore: (select?: (s: typeof store) => unknown) =>
      select ? select(store) : store,
    taskActive: (phase?: string) => !!phase && phase !== "completed",
  };
});

const sidebar = () =>
  renderToStaticMarkup(
    <TooltipProvider>
      <Sidebar />
    </TooltipProvider>,
  );

beforeEach(() => {
  Object.assign(view, {
    language: "Русский",
    activePage: "home",
    source: "home",
    query: "",
    phase: "",
    edition: "all",
    sidebarCollapsed: false,
    resolvedTheme: "dark",
    profile: { connected: false, subscribed: false, verified: false },
  });
});

describe("sidebar", () => {
  it("keeps all seven destinations in order for guests, including in compact mode", () => {
    for (const compact of [false, true]) {
      view.sidebarCollapsed = compact;
      view.resolvedTheme = compact ? "light" : "dark";
      const html = sidebar();
      expect(
        Array.from(html.matchAll(/data-page="([^"]+)"/g), (match) => match[1]),
      ).toEqual([
        "home",
        "weakauras",
        "myBuilds",
        "downloads",
        "news",
        "account",
        "settings",
      ]);
      for (const name of [
        "UI-паки",
        "WeakAuras / CDM",
        "Мои сборки",
        "Загрузки",
        "Новости",
        "Войти через Discord",
        "Настройки",
      ]) {
        expect(html).toContain('aria-label="' + name + '"');
      }
    }
    expect(pageShortcuts).toEqual({
      home: "1",
      weakauras: "2",
      myBuilds: "3",
      downloads: "4",
      news: "5",
      account: "6",
      settings: ",",
    });
  });

  it.each(["light", "dark"])(
    "separates navigation, catalog tools and account in %s mode",
    (theme) => {
      view.resolvedTheme = theme;
      const html = sidebar();
      const nav = html.split("<nav")[1].split("</nav>")[0];
      expect(nav.match(/data-page=/g)).toHaveLength(5);
      expect(nav).not.toContain('data-page="account"');
      expect(nav).toContain('class="rail-count">2</span>');
      expect(nav.match(/class="rail-count"/g)).toHaveLength(1);
      expect(html).toContain('type="search"');
      expect(html).toContain("Ctrl+K");
      expect(html).not.toContain("Все версии WoW");
      expect(html).toContain('class="sidebar-symbol"');
      expect(html).not.toContain("sidebar-wordmark");
      expect(html).toContain("Убрать из избранного · FirwhoUI");
      expect(html).toContain("Избранные креаторы");
      expect(html).toContain("Rasl · 2");
      expect(html).toContain("Kiratank · 1");
      expect(html).toContain("Есть обновления");
      expect(html).toContain("DPS Color · Новая версия 2.7.1");
      expect(html).not.toContain("Последнее обновление");
      expect(html.split("<footer")[1]).toContain("Настройки");
    },
  );

  it("uses the current English catalog selection and keeps compact actions accessible", () => {
    Object.assign(view, {
      language: "English",
      query: "Rasl",
      edition: "midnight",
    });
    const html = sidebar();
    expect(html).not.toContain("Game edition");
    expect(html).toContain("Collapse sidebar");
    expect(html).toContain('value="Rasl"');
    expect(html).toContain("Updates available");
    expect(html).toContain("Sign in with Discord");
    view.sidebarCollapsed = true;
    const compact = sidebar();
    expect(compact).toContain('aria-label="Search builds and creators"');
    expect(compact).toContain('aria-label="Manage favorite creators"');
    expect(compact).not.toContain('type="search"');
    expect(compact).toContain('aria-label="Kiratank · 1"');
  });

  it("shows real connection status instead of always labeling connected users as subscribers", () => {
    Object.assign(view.profile, {
      connected: true,
      username: "Guest",
      verified: false,
      subscribed: false,
    });
    expect(sidebar()).toContain("Подключён");
    expect(sidebar()).not.toContain("Подписчик");
    view.profile.verified = true;
    expect(sidebar()).toContain("Нет роли");
    expect(sidebar()).not.toContain("Подписчик");
  });

  it("shows a real task only for an authorized profile and while active", () => {
    view.phase = "downloading";
    expect(sidebar()).not.toContain("Published UI");
    Object.assign(view.profile, {
      connected: true,
      username: "Player",
      verified: true,
      subscribed: true,
    });
    const active = sidebar();
    expect(active).toContain("Подписчик");
    expect(active).toContain("Player");
    expect(active).toContain("Последнее обновление");
    expect(active).toContain("Published UI");
    expect(active).toContain('value="25"');
    expect(active.split("</nav>")[0].match(/class="rail-count"/g)).toHaveLength(
      2,
    );
    view.phase = "completed";
    expect(sidebar()).not.toContain("Последнее обновление");
  });

  it.each([
    ["home", "UI-паки", "К каталогу"],
    ["weakauras", "WeakAuras / CDM", "К WeakAuras / CDM"],
    ["myBuilds", "Мои сборки", "К моим сборкам"],
  ])("retains the build origin %s", (source, label, back) => {
    view.activePage = "build";
    view.source = source;
    const html = sidebar();
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="' + label + '" aria-current="page"');
    expect(renderToStaticMarkup(<TopNav />)).toContain(back);
  });

  it("keeps UI tools under UI Packs and aura pages under WeakAuras / CDM in English", () => {
    view.language = "English";
    for (const page of ["games", "details", "profiles", "uipacks"]) {
      view.activePage = page;
      expect(sidebar()).toContain('aria-label="UI Packs" aria-current="page"');
    }
    for (const page of ["weakauras", "auras"]) {
      view.activePage = page;
      expect(sidebar()).toContain(
        'aria-label="WeakAuras / CDM" aria-current="page"',
      );
    }
  });

  it("shows only unlocked examples to development guests, without download history", () => {
    const html = renderToStaticMarkup(<MyBuildsPage />);
    expect(html).toContain("Демо-режим");
    expect(html).toContain("DPS Color");
    expect(html).toContain("DPS Dark");
    expect(html).not.toContain("Rasl UI");
    expect(html).not.toContain("KiraUI");
    expect(html).not.toContain("Published UI");
    expect(renderToStaticMarkup(<DownloadsPage />)).toContain(
      "Войдите через Discord",
    );
  });
  it("keeps connected users without a role out of the preview and live list", () => {
    view.profile.connected = true;
    const html = renderToStaticMarkup(<MyBuildsPage />);
    expect(html).toContain("подтверждённая роль");
    expect(html).not.toContain("Published UI");
    expect(html).not.toContain("DPS Color");
  });
  it("renders each server-approved package once, without any demo cards", () => {
    view.profile = { connected: true, verified: true, subscribed: true };
    const html = renderToStaticMarkup(<MyBuildsPage />);
    expect(html.match(/Published UI/g)).toHaveLength(1);
    expect(html.match(/Second UI/g)).toHaveLength(1);
    expect(html).not.toContain("DPS Color");
    expect(html).toContain("Загрузить");
    expect(html).toContain("Обновить</button>");
    expect(html).not.toContain("Переустановить");
  });
});
