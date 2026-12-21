import { create } from "zustand";
import type { PageKey } from "../types";
import {
  BeginDiscordLogin,
  DiscordProfile,
  RefreshDiscordProfile,
  LogoutDiscord,
} from "../platform/desktop";

type Language = "English" | "Русский";
export interface AuthProfile {
  connected: boolean;
  subscribed: boolean;
  verified: boolean;
  id: string;
  username: string;
  avatarUrl: string;
  roles: string[];
  entitlements: string[];
  tier: string;
  message: string;
  checkedAt: number;
  loginPending: boolean;
}
const blankProfile = (): AuthProfile => ({
  connected: false,
  subscribed: false,
  verified: false,
  id: "",
  username: "",
  avatarUrl: "",
  roles: [],
  entitlements: [],
  tier: "none",
  message: "",
  checkedAt: 0,
  loginPending: false,
});
interface UIState {
  activePage: PageKey;
  selectedGameId: string;
  selectedPackId: string;
  selectedAuraGameId: string;
  language: Language;
  profile: AuthProfile;
  authReady: boolean;
  authBusy: boolean;
  authError: string;
  animations: boolean;
  setAnimations: (enabled: boolean) => void;
  setActivePage: (page: PageKey) => void;
  openGameDetails: (id: string) => void;
  openPackProfiles: (id: string) => void;
  openAuraProfiles: (id: string) => void;
  selectInstallGame: (id: string) => void;
  selectInstallVariant: (variant: "color" | "dark") => void;
  selectAuraGame: (id: string) => void;
  setLanguage: (language: Language) => void;
  refreshAuth: (force?: boolean) => Promise<void>;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}
let revision = 0;
let reading = false;
const savedLanguage: Language =
  typeof localStorage !== "undefined" &&
  localStorage.getItem("firwho.language") === "Русский"
    ? "Русский"
    : "English";
const savedAnimations = (() => {
  try {
    return (
      JSON.parse(localStorage.getItem("firwho.settings") || "{}").animations !==
      false
    );
  } catch {
    return true;
  }
})();
// Remove the old untrusted authorization cache; session credentials stay in Go.
if (typeof localStorage !== "undefined")
  localStorage.removeItem("firwho.discord.profile");

export const useUIStore = create<UIState>((set, get) => ({
  activePage: "home",
  selectedGameId: "tbc-anniversary",
  selectedPackId: "ui-dps-color",
  selectedAuraGameId: "tbc-anniversary",
  language: savedLanguage,
  profile: blankProfile(),
  authReady: false,
  authBusy: false,
  authError: "",
  animations: savedAnimations,
  setAnimations: (animations) => {
    let settings = {};
    try {
      settings = JSON.parse(localStorage.getItem("firwho.settings") || "{}");
    } catch {
      /* use defaults */
    }
    localStorage.setItem(
      "firwho.settings",
      JSON.stringify({ ...settings, animations }),
    );
    set({ animations });
  },
  setActivePage: (activePage) => set({ activePage }),
  openGameDetails: (selectedGameId) =>
    set({ activePage: "details", selectedGameId }),
  openPackProfiles: (selectedPackId) =>
    set({ activePage: "profiles", selectedPackId }),
  openAuraProfiles: (selectedAuraGameId) =>
    set({ activePage: "auras", selectedAuraGameId }),
  selectInstallGame: (selectedGameId) => set({ selectedGameId }),
  selectInstallVariant: (variant) =>
    set({ selectedPackId: `ui-dps-${variant}` }),
  selectAuraGame: (selectedAuraGameId) => set({ selectedAuraGameId }),
  setLanguage: (language) => {
    localStorage.setItem("firwho.language", language);
    set({ language });
  },
  refreshAuth: async (force = false) => {
    if (reading || get().authBusy) return;
    if (force) set({ authError: "" });
    reading = true;
    const current = revision;
    try {
      const fresh = await (force ? RefreshDiscordProfile() : DiscordProfile());
      if (current === revision)
        set({
          profile: {
            ...blankProfile(),
            ...fresh,
            roles: fresh.roles ?? [],
            entitlements: fresh.entitlements ?? [],
          },
          authReady: true,
        });
    } catch {
      if (current === revision)
        set({
          profile: {
            ...blankProfile(),
            message: "Не удалось связаться с приложением. Повторите проверку.",
          },
          authReady: true,
        });
    } finally {
      reading = false;
    }
  },
  login: async () => {
    if (get().authBusy || get().profile.loginPending) return;
    revision++;
    set({ authBusy: true, authError: "" });
    try {
      await BeginDiscordLogin();
      set({
        profile: {
          ...get().profile,
          verified: false,
          subscribed: false,
          loginPending: true,
          message: "Завершите вход в браузере",
        },
      });
    } catch (error) {
      set({ authError: String(error) });
    } finally {
      set({ authBusy: false });
    }
    await get().refreshAuth();
  },
  logout: async () => {
    if (get().authBusy) return;
    revision++;
    set({ authBusy: true, profile: blankProfile(), authError: "" });
    try {
      await LogoutDiscord();
    } catch (error) {
      set({ authError: String(error) });
    } finally {
      set({ authBusy: false });
    }
    await get().refreshAuth();
  },
}));
