import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePackageStore } from "./packageStore";

const api = vi.hoisted(() => ({
  InstallV1Package: vi.fn(),
  InstallerState: vi.fn(),
}));
vi.mock("../platform/desktop", () => api);
const state = (phase: string, taskId = "current", gameId = "midnight") => ({
  task: {
    taskId,
    gameId,
    packageId: "demo",
    phase,
    message: "test error",
    version: "2.0",
  },
  folders: {},
  installed: [],
});
const run = () =>
  usePackageStore.getState().installV1("demo", "release-2", "midnight");

describe("V1 installation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    usePackageStore.setState(usePackageStore.getInitialState());
    api.InstallV1Package.mockResolvedValue("current");
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  it("waits for this job to complete, keeping other installs disabled", async () => {
    api.InstallerState.mockResolvedValueOnce(state("authorizing"))
      .mockResolvedValueOnce(state("installing"))
      .mockResolvedValueOnce(state("completed"));
    const result = run();
    await vi.advanceTimersByTimeAsync(0);
    expect(api.InstallV1Package).toHaveBeenCalledWith(
      "demo",
      "release-2",
      "stable",
      "midnight",
    );
    expect(usePackageStore.getState().pendingInstall).toBe("demo");
    await expect(run()).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(750);
    expect(usePackageStore.getState().state?.task?.phase).toBe("installing");
    expect(usePackageStore.getState().pendingInstall).toBe("demo");
    await vi.advanceTimersByTimeAsync(750);
    await expect(result).resolves.toMatchObject({
      phase: "completed",
      version: "2.0",
    });
    expect(usePackageStore.getState().pendingInstall).toBe("");
  });
  it.each([
    state("error"),
    state("completed", "old"),
    state("completed", "current", "wrath-classic"),
    { task: null },
  ])("rejects failed or unrelated jobs %#", async (snapshot) => {
    api.InstallerState.mockResolvedValue(snapshot);
    await expect(run()).rejects.toThrow();
    expect(usePackageStore.getState().pendingInstall).toBe("");
    expect(usePackageStore.getState().actionError).toBeTruthy();
  });
  it("reports cancellation separately", async () => {
    api.InstallerState.mockResolvedValue(state("cancelled"));
    await expect(run()).resolves.toMatchObject({ phase: "cancelled" });
    expect(usePackageStore.getState().pendingInstall).toBe("");
  });
});
