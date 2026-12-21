import { create } from "zustand";
import { desktopCall, nativeAvailable } from "../platform/desktop";
import { useUIStore } from "./uiStore";
type Theme = "light" | "dark" | "system";
type ShellState = {
  theme: Theme;
  resolvedTheme: "light" | "dark";
  sidebarCollapsed: boolean;
  favoriteCreators: string[] | null;
  setFavoriteCreators: (names: string[]) => void;
  ready: boolean;
  setTheme: (theme: Theme) => void;
  toggleSidebar: () => void;
};
const resolveTheme = (theme: Theme): "light" | "dark" =>
  theme === "system"
    ? matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light"
    : theme;
function applyTheme(theme: Theme) {
  const resolved = resolveTheme(theme);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  return resolved;
}
const favoritesKey = "uiLabs.favoriteCreators";
function favoritesFrom(value: unknown) {
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string"))
    return null;
  return value.map((name) => (name === "UI Labs" ? "FirwhoUI" : name));
}
function localFavorites() {
  try {
    return favoritesFrom(
      JSON.parse(localStorage.getItem(favoritesKey) ?? "null"),
    );
  } catch {
    return null;
  }
}
function saveFavorites(names: string[] | null) {
  localStorage.setItem(favoritesKey, JSON.stringify(names));
}
const initialTheme = (localStorage.getItem("firwho.theme") || "dark") as Theme;
export const useShellStore = create<ShellState>((set, get) => ({
  theme: initialTheme,
  resolvedTheme: applyTheme(initialTheme),
  sidebarCollapsed: false,
  favoriteCreators: localFavorites(),
  setFavoriteCreators: (names) => {
    saveFavorites(names);
    set({ favoriteCreators: names });
    persistPreferences();
  },
  ready: false,
  setTheme: (theme) => {
    localStorage.setItem("firwho.theme", theme);
    set({ theme, resolvedTheme: applyTheme(theme) });
    persistPreferences();
  },
  toggleSidebar: () => {
    set({ sidebarCollapsed: !get().sidebarCollapsed });
    persistPreferences();
  },
}));
let timer: ReturnType<typeof setTimeout> | undefined;
type Preferences = {
  theme: Theme;
  sidebarCollapsed: boolean;
  language: "English" | "Русский";
  animations: boolean;
  settings: Record<string, unknown>;
};
function snapshot(): Preferences {
  const shell = useShellStore.getState(),
    ui = useUIStore.getState();
  let settings = {};
  try {
    settings = JSON.parse(localStorage.getItem("firwho.settings") || "{}");
  } catch {
    /* defaults */
  }
  return {
    theme: shell.theme,
    sidebarCollapsed: shell.sidebarCollapsed,
    language: ui.language,
    animations: ui.animations,
    settings: { ...settings, favoriteCreators: shell.favoriteCreators },
  };
}
let confirmed: Preferences | undefined;
let preferenceRevision = 0;
let saving = Promise.resolve();
let restoring = false;
function restorePreferences(data: Preferences) {
  restoring = true;
  localStorage.setItem("firwho.theme", data.theme);
  localStorage.setItem("firwho.language", data.language);
  localStorage.setItem("firwho.settings", JSON.stringify(data.settings));
  const favoriteCreators = favoritesFrom(data.settings.favoriteCreators);
  saveFavorites(favoriteCreators);
  useShellStore.setState({
    favoriteCreators,
    theme: data.theme,
    resolvedTheme: applyTheme(data.theme),
    sidebarCollapsed: data.sidebarCollapsed,
  });
  useUIStore.setState({ language: data.language, animations: data.animations });
  window.dispatchEvent(new Event("firwho:preferences-restored"));
  restoring = false;
}
export function persistPreferences() {
  if (restoring || !nativeAvailable() || !useShellStore.getState().ready)
    return;
  const ticket = ++preferenceRevision;
  clearTimeout(timer);
  timer = setTimeout(() => {
    const payload = snapshot();
    // Serialize writes so an older background save cannot overwrite newer input.
    saving = saving.then(async () => {
      try {
        await desktopCall("WritePreferences", [payload]);
        confirmed = payload;
      } catch {
        if (ticket === preferenceRevision && confirmed)
          restorePreferences(confirmed);
        window.dispatchEvent(new CustomEvent("firwho:preference-error"));
      }
    });
  }, 250);
}
let boot: Promise<void> | undefined;
export function bootstrapPreferences() {
  return (boot ??= (async () => {
    if (nativeAvailable()) {
      const data =
        await desktopCall<Record<string, unknown>>("ReadPreferences");
      const theme = ["light", "dark", "system"].includes(String(data.theme))
        ? (data.theme as Theme)
        : initialTheme;
      useShellStore.setState({
        theme,
        resolvedTheme: applyTheme(theme),
        sidebarCollapsed: data.sidebarCollapsed === true,
      });
      if (data.settings && typeof data.settings === "object") {
        localStorage.setItem("firwho.settings", JSON.stringify(data.settings));
        if ("favoriteCreators" in data.settings) {
          const favoriteCreators = favoritesFrom(
            data.settings.favoriteCreators,
          );
          saveFavorites(favoriteCreators);
          useShellStore.setState({ favoriteCreators });
        }
      }
      if (data.language === "Русский" || data.language === "English")
        useUIStore.getState().setLanguage(data.language);
      if (typeof data.animations === "boolean")
        useUIStore.getState().setAnimations(data.animations);
    }
    confirmed = snapshot();
    useShellStore.setState({ ready: true });
    useUIStore.subscribe((state, previous) => {
      if (
        state.language !== previous.language ||
        state.animations !== previous.animations
      )
        persistPreferences();
    });
    matchMedia("(prefers-color-scheme: dark)").addEventListener(
      "change",
      () => {
        if (useShellStore.getState().theme === "system")
          useShellStore.setState({ resolvedTheme: applyTheme("system") });
      },
    );
  })());
}
