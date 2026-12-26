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
  it("retries status reads after interruption without reinstalling", async () => {
    api.InstallerState.mockRejectedValueOnce(
      new Error("offline"),
    ).mockResolvedValueOnce(state("completed"));
    const result = run();
    await vi.advanceTimersByTimeAsync(750);
    await expect(result).resolves.toMatchObject({ phase: "completed" });
    expect(api.InstallV1Package).toHaveBeenCalledOnce();
  });
  it("stops polling an unavailable engine without reporting success", async () => {
    api.InstallerState.mockRejectedValue(new Error("offline"));
    const result = expect(run()).rejects.toThrow("offline");
    await vi.advanceTimersByTimeAsync(5000);
    await result;
    expect(api.InstallV1Package).toHaveBeenCalledOnce();
    expect(usePackageStore.getState().pendingInstall).toBe("");
  });
  it("clears only recovered read errors", async () => {
    const { poll } = usePackageStore.getState();
    api.InstallerState.mockRejectedValueOnce(
      new Error("offline"),
    ).mockResolvedValue(state("completed"));
    await poll();
    expect(usePackageStore.getState().actionError).toContain("offline");
    await poll();
    expect(usePackageStore.getState().actionError).toBe("");
    usePackageStore.setState({ actionError: "install failed" });
    await poll();
    expect(usePackageStore.getState().actionError).toBe("install failed");
  });
  it("reports cancellation separately", async () => {
    api.InstallerState.mockResolvedValue(state("cancelled"));
    await expect(run()).resolves.toMatchObject({ phase: "cancelled" });
    expect(usePackageStore.getState().pendingInstall).toBe("");
  });
});
