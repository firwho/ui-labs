import { beforeEach, expect, it, vi } from "vitest";
const engine = vi.hoisted(() => ({ install: vi.fn(), state: vi.fn() }));
vi.mock("../platform/desktop", () => ({
  InstallPackage: engine.install,
  InstallerState: engine.state,
  PackageCatalog: vi.fn(),
  CancelPackageInstall: vi.fn(),
  CopyPackageAura: vi.fn(),
  ChoosePackageGameFolder: vi.fn(),
}));
beforeEach(() => {
  vi.resetModules();
  engine.install.mockReset();
  engine.state.mockReset();
});
it("shows pending feedback immediately, blocks duplicate submissions and clears it on failure", async () => {
  const { usePackageStore } = await import("./packageStore");
  let fail!: (error: Error) => void;
  engine.install.mockImplementation(
    () =>
      new Promise((_, reject) => {
        fail = reject;
      }),
  );
  const pending = usePackageStore.getState().install("example-ui");
  expect(usePackageStore.getState().pendingInstall).toBe("example-ui");
  await usePackageStore.getState().install("example-ui");
  expect(engine.install).toHaveBeenCalledOnce();
  fail(new Error("subscription verification unavailable"));
  await pending;
  expect(usePackageStore.getState().pendingInstall).toBe("");
  expect(usePackageStore.getState().actionError).toContain(
    "subscription verification unavailable",
  );
  expect(usePackageStore.getState().state).toBeNull();
});
