import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sampleMemberships } from "../data/creatorMemberships";
import { filterBuilds, sampleBuilds } from "../data/storefront";
import AccountPage from "./AccountPage";

const view = vi.hoisted(() => ({
  desktop: true,
  language: "Русский",
  authReady: true,
  authBusy: false,
  authError: "",
  profile: {
    connected: false,
    verified: false,
    subscribed: false,
    loginPending: false,
    username: "",
    avatarUrl: "",
    checkedAt: 0,
    message: "",
    roles: ["UI Gold"],
  },
  login: vi.fn(),
  logout: vi.fn(),
  refreshAuth: vi.fn(),
}));
vi.mock("../store/shellStore", () => ({ useShellStore: vi.fn() }));
vi.mock("../platform/desktop", () => ({
  nativeAvailable: () => view.desktop,
  CreatorMemberships: vi.fn(),
  RedeemAccessCode: vi.fn(),
}));
vi.mock("../store/uiStore", () => ({
  useUIStore: (select?: (s: typeof view) => unknown) =>
    select ? select(view) : view,
}));
const initialProfile = { ...view.profile };
beforeEach(() => {
  Object.assign(view, {
    desktop: true,
    language: "Русский",
    authReady: true,
    authBusy: false,
    authError: "",
    profile: { ...initialProfile },
  });
});
const render = () => renderToStaticMarkup(<AccountPage />);

describe("creator memberships", () => {
  it("uses the same creators and restricted builds as the catalog", () => {
    for (const membership of sampleMemberships) {
      const builds = filterBuilds(sampleBuilds, membership.creator, "all");
      expect(builds.length).toBeGreaterThan(0);
      expect(builds.every((b) => b.creator === membership.creator)).toBe(true);
      expect(
        builds.some(
          (b) => b.name === membership.restrictedBuild && b.status === "locked",
        ),
      ).toBe(true);
      expect(membership.requiredTier).toBeTruthy();
    }
  });
  it.each(["Русский", "English"])(
    "shows example roles and a tier hint in %s",
    (language) => {
      view.desktop = false;
      view.language = language;
      const html = render();
      expect(html).toContain(
        language === "Русский" ? "Демо-данные" : "Sample data",
      );
      expect(html).toContain(
        language === "Русский" ? "Роль не назначена" : "No role assigned",
      );
      for (const entry of sampleMemberships) {
        expect(html).toContain(entry.server);
        for (const role of entry.roles) expect(html).toContain(role);
        expect(html).toContain(entry.requiredTier);
      }
      expect(html).not.toContain("UI Gold");
      expect(html).not.toContain("Доступ подтверждён");
      expect(html).not.toContain("Access verified");
      expect(html).toContain("UIL-XXXX-XXXX");
      expect(html).toContain("https://ui-labs-portal.pages.dev/terms");
      expect(html).toContain("https://ui-labs-portal.pages.dev/privacy");
    },
  );
});

describe("Discord account controls", () => {
  it("previews the account without pretending Discord is available in Vite", () => {
    view.desktop = false;
    view.profile.message = "Не удалось связаться с приложением";
    const html = render();
    expect(html).toContain("настольном приложении UI Labs");
    expect(html).toMatch(/<button[^>]*disabled/);
    expect(html).not.toContain(view.profile.message);
  });
  it("never substitutes demo roles for missing desktop data", () => {
    for (const connected of [false, true]) {
      view.profile.connected = connected;
      const html = render();
      expect(html).not.toContain("Демо-данные");
      for (const entry of sampleMemberships)
        expect(html).not.toContain(entry.server);
      if (connected) expect(html).toContain("Проверяем серверы");
    }
  });
  it("offers cancellation during login and prevents another login", () => {
    view.profile.loginPending = true;
    const html = render();
    expect(html).toContain("Отменить вход");
    expect(html).not.toContain("Войти через Discord");
    expect(view.login).not.toHaveBeenCalled();
  });
  it("uses the verified profile for account status and retains refresh, reconnect and logout", () => {
    Object.assign(view.profile, {
      connected: true,
      username: "Example",
      verified: true,
      subscribed: true,
      checkedAt: 1700000000000,
    });
    const html = render();
    for (const label of [
      "Example",
      "Доступ подтверждён",
      "Проверить доступ",
      "Войти заново",
      "Выйти",
      "Последняя проверка",
    ])
      expect(html).toContain(label);
    expect(html).not.toContain("UI Gold");
    view.profile.verified = false;
    expect(render()).toContain("Доступ пока не подтверждён");
  });
  it("retains error details and removes the old server name from the join prompt", () => {
    Object.assign(view.profile, {
      connected: true,
      verified: true,
      message: "Вступите в Discord-сервер Firwho для проверки подписки",
    });
    expect(render()).not.toContain("Firwho");
    expect(render()).toContain("Роль с доступом не найдена");
    view.authError = "Ошибка соединения";
    expect(render()).toContain(view.authError);
  });
});
