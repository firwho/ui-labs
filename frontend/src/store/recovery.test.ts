import { afterEach, expect, it, vi } from "vitest";
import { useCatalogStore, watchCatalogRecovery } from "./catalogStore";
import { useUIStore } from "./uiStore";

const engine = vi.hoisted(() => ({
  DiscordProfile: vi.fn(),
  RefreshDiscordProfile: vi.fn(),
  BeginDiscordLogin: vi.fn(),
  LogoutDiscord: vi.fn(),
}));
vi.mock("../platform/desktop", () => engine);
const catalog = vi.hoisted(() => vi.fn());
vi.mock("../lib/v1Api", () => ({
  API_BASE_URL: "https://example.invalid",
  loadV1Catalog: catalog,
}));

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
  useCatalogStore.setState(useCatalogStore.getInitialState());
  useUIStore.setState(useUIStore.getInitialState());
});

it.each(["online", "timer"])(
  "recovers a failed catalog on %s and stops retrying",
  async (reason) => {
    vi.useFakeTimers();
    catalog
      .mockResolvedValueOnce({ live: false })
      .mockResolvedValue({ live: true, creators: [], builds: [] });
    const events = new EventTarget();
    const stop = watchCatalogRecovery(events);
    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(useCatalogStore.getState().liveLoaded).toBe(false);
      if (reason === "online") events.dispatchEvent(new Event("online"));
      await vi.advanceTimersByTimeAsync(reason === "online" ? 0 : 5000);
      expect(useCatalogStore.getState().liveLoaded).toBe(true);
      await vi.advanceTimersByTimeAsync(60000);
      expect(catalog).toHaveBeenCalledTimes(2);
    } finally {
      stop();
    }
  },
);

it("cancels retries when the app closes", async () => {
  vi.useFakeTimers();
  const events = new EventTarget();
  catalog.mockResolvedValue({ live: false });
  const stop = watchCatalogRecovery(events);
  stop();
  events.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(90000);
  expect(catalog).toHaveBeenCalledOnce();
});

it("recovers the local session after an unavailable engine without starting Discord login", async () => {
  engine.DiscordProfile.mockRejectedValueOnce(
    new Error("offline"),
  ).mockResolvedValue({
    id: "222",
    connected: true,
    verified: true,
    subscribed: false,
  });
  const { refreshAuth } = useUIStore.getState();
  await refreshAuth();
  expect(useUIStore.getState().profile.verified).toBe(false);
  await refreshAuth();
  expect(useUIStore.getState().profile).toMatchObject({
    id: "222",
    verified: true,
    subscribed: false,
  });
  expect(engine.BeginDiscordLogin).not.toHaveBeenCalled();
  expect(engine.LogoutDiscord).not.toHaveBeenCalled();
});

it("ignores a stale profile after logout during a connection interruption", async () => {
  let reply!: (value: unknown) => void;
  engine.DiscordProfile.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        reply = resolve;
      }),
  );
  const pending = useUIStore.getState().refreshAuth();
  await useUIStore.getState().logout();
  reply({ id: "222", connected: true, verified: true, subscribed: true });
  await pending;
  expect(useUIStore.getState().profile.connected).toBe(false);
  expect(useUIStore.getState().profile.id).toBe("");
});
