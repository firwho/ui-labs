import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const engine = vi.hoisted(() => ({ call: vi.fn() }));
const ui = vi.hoisted(() => {
  let state = { language: "Русский", animations: true };
  return {
    getState: () => ({
      ...state,
      setLanguage: (language: string) => {
        state = { ...state, language };
      },
      setAnimations: (animations: boolean) => {
        state = { ...state, animations };
      },
    }),
    setState: (patch: Partial<typeof state>) => {
      state = { ...state, ...patch };
    },
    subscribe: vi.fn(),
  };
});
vi.mock("../platform/desktop", () => ({
  nativeAvailable: () => true,
  desktopCall: engine.call,
}));
vi.mock("./uiStore", () => ({ useUIStore: ui }));

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  engine.call.mockReset();
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  vi.stubGlobal("document", { documentElement: { dataset: {}, style: {} } });
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
  }));
  engine.call.mockImplementation(async (method: string) =>
    method === "ReadPreferences"
      ? {
          theme: "dark",
          sidebarCollapsed: false,
          language: "Русский",
          animations: true,
          settings: {},
        }
      : undefined,
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("optimistic preferences", () => {
  it("migrates favorite names and saves removal and re-adding alongside preferences", async () => {
    localStorage.setItem(
      "uiLabs.favoriteCreators",
      JSON.stringify(["UI Labs"]),
    );
    const { useShellStore, bootstrapPreferences } =
      await import("./shellStore");
    await bootstrapPreferences();
    expect(useShellStore.getState().favoriteCreators).toEqual(["FirwhoUI"]);
    for (const names of [[], ["FirwhoUI", "Rasl"]]) {
      useShellStore.getState().setFavoriteCreators(names);
      await vi.advanceTimersByTimeAsync(250);
      expect(
        JSON.parse(localStorage.getItem("uiLabs.favoriteCreators")!),
      ).toEqual(names);
      expect(engine.call).toHaveBeenLastCalledWith("WritePreferences", [
        expect.objectContaining({
          settings: expect.objectContaining({ favoriteCreators: names }),
        }),
      ]);
    }
  });
  it("restores even an empty favorites list from desktop settings", async () => {
    engine.call.mockResolvedValueOnce({ settings: { favoriteCreators: [] } });
    const { useShellStore, bootstrapPreferences } =
      await import("./shellStore");
    await bootstrapPreferences();
    expect(useShellStore.getState().favoriteCreators).toEqual([]);
  });
  it("updates immediately and batches the latest state into a background save", async () => {
    const { useShellStore, bootstrapPreferences } =
      await import("./shellStore");
    await bootstrapPreferences();
    engine.call.mockClear();
    useShellStore.getState().setTheme("light");
    useShellStore.getState().toggleSidebar();
    expect(useShellStore.getState().resolvedTheme).toBe("light");
    expect(engine.call).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(250);
    expect(engine.call).toHaveBeenCalledExactlyOnceWith("WritePreferences", [
      expect.objectContaining({ theme: "light", sidebarCollapsed: true }),
    ]);
  });
  it("rolls back to the last confirmed state on a failed save", async () => {
    const { useShellStore, bootstrapPreferences } =
      await import("./shellStore");
    await bootstrapPreferences();
    const failed = vi.fn();
    window.addEventListener("firwho:preference-error", failed);
    engine.call.mockRejectedValueOnce(new Error("disk unavailable"));
    useShellStore.getState().setTheme("light");
    expect(useShellStore.getState().theme).toBe("light");
    await vi.advanceTimersByTimeAsync(250);
    expect(useShellStore.getState().theme).toBe("dark");
    expect(localStorage.getItem("firwho.theme")).toBe("dark");
    expect(failed).toHaveBeenCalledOnce();
  });
  it("serializes saves and never rolls back a newer user action for an old failure", async () => {
    const { useShellStore, bootstrapPreferences } =
      await import("./shellStore");
    await bootstrapPreferences();
    engine.call.mockClear();
    let rejectFirst!: (error: Error) => void;
    engine.call.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          rejectFirst = reject;
        }),
    );
    useShellStore.getState().setTheme("light");
    await vi.advanceTimersByTimeAsync(250);
    useShellStore.getState().toggleSidebar();
    await vi.advanceTimersByTimeAsync(250);
    expect(engine.call).toHaveBeenCalledTimes(1);
    rejectFirst(new Error("first save failed"));
    await vi.advanceTimersByTimeAsync(0);
    expect(engine.call).toHaveBeenCalledTimes(2);
    expect(useShellStore.getState().theme).toBe("light");
    expect(useShellStore.getState().sidebarCollapsed).toBe(true);
  });
});
