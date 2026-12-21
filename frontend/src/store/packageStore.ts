import { create } from "zustand";
import {
  PackageCatalog,
  InstallerState,
  InstallPackage,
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
  install: (id: string) => Promise<void>;
  cancel: () => Promise<void>;
  copyAura: (id: string) => Promise<void>;
  chooseFolder: (id: string) => Promise<void>;
};
let polling = false;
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
    if (polling) return;
    polling = true;
    try {
      set({ state: await InstallerState() });
    } catch (error) {
      set({ actionError: String(error) });
    } finally {
      polling = false;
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
