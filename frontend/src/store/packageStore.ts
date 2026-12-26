import { create } from "zustand";
import {
  PackageCatalog,
  InstallerState,
  InstallPackage,
  InstallV1Package,
  CancelPackageInstall,
  CopyPackageAura,
  ChoosePackageGameFolder,
} from "../platform/desktop";
import type { main } from "../platform/models";

export type PublishedPackage = main.PackageInfo;
type PackageState = {
  packages: PublishedPackage[];
  configured: boolean;
  loading: boolean;
  ready: boolean;
  error: string;
  loadedAt: number;
  state: main.InstallerState | null;
  actionError: string;
  copying: string;
  copied: string;
  pendingInstall: string;
  loadCatalog: () => Promise<void>;
  poll: () => Promise<void>;
  installV1: (
    id: string,
    versionId: string,
    gameId: string,
    channel?: "stable" | "beta",
  ) => Promise<main.InstallTask>;
  install: (id: string) => Promise<void>;
  cancel: () => Promise<void>;
  copyAura: (id: string) => Promise<void>;
  chooseFolder: (id: string) => Promise<void>;
};
let polling = false;
let lastPollError = "";
let trackingV1 = false;
export const usePackageStore = create<PackageState>((set, get) => ({
  packages: [],
  configured: false,
  loading: false,
  ready: false,
  error: "",
  loadedAt: 0,
  state: null,
  actionError: "",
  copying: "",
  copied: "",
  pendingInstall: "",
  loadCatalog: async () => {
    if (get().loading) return;
    set({ loading: true, error: "" });
    try {
      const catalog = await PackageCatalog();
      set({
        packages: catalog.packages ?? [],
        configured: catalog.configured,
        ready: true,
        loadedAt: Date.now(),
      });
    } catch (error) {
      set({ error: String(error), ready: true });
    } finally {
      set({ loading: false });
    }
  },
  poll: async () => {
    if (polling || trackingV1) return;
    polling = true;
    try {
      const state = await InstallerState();
      if (!trackingV1) {
        set({
          state,
          ...(get().actionError === lastPollError ? { actionError: "" } : {}),
        });
        lastPollError = "";
      }
    } catch (error) {
      if (
        !trackingV1 &&
        (!get().actionError || get().actionError === lastPollError)
      ) {
        lastPollError = String(error);
        set({ actionError: lastPollError });
      }
    } finally {
      polling = false;
    }
  },
  // Acknowledging the command only starts the job. Keep observing it even if
  // the user changes games or leaves the build page.
  installV1: async (id, versionId, gameId, channel = "stable") => {
    if (get().pendingInstall || taskActive(get().state?.task?.phase))
      throw new Error("Another installation is in progress");
    trackingV1 = true;
    set({ pendingInstall: id, actionError: "" });
    try {
      const taskId = await InstallV1Package(id, versionId, channel, gameId);
      let failures = 0;
      for (;;) {
        let state: main.InstallerState;
        try {
          state = await InstallerState();
          failures = 0;
        } catch (error) {
          // A missed status read is safe to retry. Never resend the install.
          if (++failures > 3) throw error;
          await new Promise((resolve) => setTimeout(resolve, 750 * failures));
          continue;
        }
        set({ state });
        const task = state.task;
        if (
          !taskId ||
          !task ||
          task.taskId !== taskId ||
          task.packageId !== id ||
          task.gameId !== gameId
        )
          throw new Error("Installation status unavailable");
        if (task.phase === "completed" || task.phase === "cancelled")
          return task;
        if (task.phase === "error")
          throw new Error(task.message || "Installation failed");
        await new Promise((resolve) => setTimeout(resolve, 750));
      }
    } catch (error) {
      set({ actionError: String(error) });
      throw error;
    } finally {
      trackingV1 = false;
      set({ pendingInstall: "" });
    }
  },
  install: async (id) => {
    if (get().pendingInstall || taskActive(get().state?.task?.phase)) return;
    set({ actionError: "", copied: "", pendingInstall: id });
    try {
      await InstallPackage(id);
      await get().poll();
    } catch (error) {
      set({ actionError: String(error) });
    } finally {
      set({ pendingInstall: "" });
    }
  },
  cancel: async () => {
    try {
      await CancelPackageInstall();
      await get().poll();
    } catch (error) {
      set({ actionError: String(error) });
    }
  },
  copyAura: async (id) => {
    set({ actionError: "", copying: id, copied: "" });
    try {
      await CopyPackageAura(id);
      set({ copied: id });
    } catch (error) {
      set({ actionError: String(error) });
    } finally {
      set({ copying: "" });
    }
  },
  chooseFolder: async (id) => {
    set({ actionError: "" });
    try {
      await ChoosePackageGameFolder(id);
      await get().poll();
    } catch (error) {
      set({ actionError: String(error) });
    }
  },
}));
export const taskActive = (phase?: string) =>
  !!phase && !["completed", "error", "cancelled"].includes(phase);
