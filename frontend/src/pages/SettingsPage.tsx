import "./utility.css";
import { useEffect, useState, useRef } from "react";
import { useUIStore } from "../store/uiStore";
import { usePackageStore } from "../store/packageStore";
import { games } from "../data/mockData";
import AppearancePanel from "../components/AppearancePanel";
import { Switch } from "../components/ui";
import { ExternalLink } from "../components/ExternalLink";
import { persistPreferences } from "../store/shellStore";

type SettingsState = {
  language: "English" | "Русский";
  notifications: boolean;
  autoUpdates: boolean;
  animations: boolean;
  minimizeToTray: boolean;
};
const defaults: SettingsState = {
  language: "English",
  notifications: true,
  autoUpdates: true,
  animations: true,
  minimizeToTray: false,
};

function SettingsPage() {
  const currentLanguage = useUIStore((state) => state.language);
  const setLanguage = useUIStore((state) => state.setLanguage);
  const setAnimations = useUIStore((state) => state.setAnimations);
  const [settings, setSettings] = useState<SettingsState>(() => {
    try {
      return {
        ...defaults,
        ...JSON.parse(localStorage.getItem("firwho.settings") || "{}"),
        language: currentLanguage,
      };
    } catch {
      return { ...defaults, language: currentLanguage };
    }
  });
  const skipRestoredSave = useRef(false);
  useEffect(() => {
    if (skipRestoredSave.current) {
      skipRestoredSave.current = false;
      return;
    }
    localStorage.setItem(
      "firwho.settings",
      JSON.stringify({ ...settings, language: currentLanguage }),
    );
    persistPreferences();
  }, [settings, currentLanguage]);
  useEffect(() => {
    const restored = () => {
      skipRestoredSave.current = true;
      try {
        setSettings({
          ...defaults,
          ...JSON.parse(localStorage.getItem("firwho.settings") || "{}"),
          language: useUIStore.getState().language,
        });
      } catch {
        /* keep current controls */
      }
    };
    window.addEventListener("firwho:preferences-restored", restored);
    return () =>
      window.removeEventListener("firwho:preferences-restored", restored);
  }, []);
  const {
    state: installerState,
    chooseFolder,
    actionError,
  } = usePackageStore();
  const gameFolders = installerState?.folders ?? {};
  const ru = currentLanguage === "Русский";
  const toggle = (key: keyof Omit<SettingsState, "language">) => {
    const value = !settings[key];
    setSettings((current) => ({ ...current, [key]: value }));
    if (key === "animations") setAnimations(value);
  };
  const rows = [
    [
      "notifications",
      ru ? "Уведомления" : "Notifications",
      ru
        ? "Показывать уведомления лаунчера."
        : "Show launcher and download notifications.",
    ],
    [
      "autoUpdates",
      ru ? "Проверять обновления при запуске" : "Check for updates on startup",
      ru
        ? "Поддерживать паки в актуальном состоянии."
        : "Keep installed packs ready for the next session.",
    ],
    [
      "animations",
      ru ? "Включить анимации" : "Enable animations",
      ru
        ? "Использовать плавные переходы."
        : "Use motion transitions across the launcher.",
    ],
    [
      "minimizeToTray",
      ru ? "Сворачивать в трей" : "Minimize to tray",
      ru
        ? "Оставлять UI Labs в системном трее."
        : "Keep UI Labs available in the system tray.",
    ],
  ] as const;
  return (
    <div className="storefront utility-page settings-page">
      <p className="settings-intro">
        {ru
          ? "Настройте UI Labs под себя"
          : "Personalize your UI Labs experience"}
      </p>
      <section className="utility-section utility-choice">
        <div className="flex items-center gap-3">
          <div>
            <label htmlFor="launcher-language" className="utility-label">
              {ru ? "Язык" : "Language"}
            </label>
            <p className="mt-1 text-sm text-muted">
              {ru ? "Выберите язык лаунчера." : "Choose the launcher language."}
            </p>
          </div>
        </div>
        <select
          id="launcher-language"
          value={currentLanguage}
          onChange={(event) => {
            const language = event.target.value as SettingsState["language"];
            setSettings((current) => ({ ...current, language }));
            setLanguage(language);
          }}
          className="utility-select"
        >
          <option>English</option>
          <option>Русский</option>
        </select>
      </section>
      <AppearancePanel />
      <section className="utility-section utility-preferences">
        {rows.map(([key, title, description]) => (
          <div key={key} className="utility-row">
            <div className="flex items-center gap-3">
              <div>
                <p className="font-semibold text-text">{title}</p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {description}
                </p>
              </div>
            </div>
            <Switch
              checked={settings[key]}
              onCheckedChange={() => toggle(key)}
              label={title}
            />
          </div>
        ))}
      </section>
      <section className="utility-section">
        <p className="font-semibold text-text">
          {ru ? "Папки игр" : "Game folders"}
        </p>
        <p className="mt-1 text-sm text-muted">
          {ru
            ? "Выбирайте папку с WoW.exe: например _retail_ или _classic_, не AddOns."
            : "Choose the folder containing WoW.exe (for example _retail_ or _classic_), not AddOns."}
        </p>
        <div className="utility-folder-list">
          {games.map(({ id, title: label }) => (
            <div key={id} className="utility-row utility-folder-row">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-text">{label}</p>
                <p className="truncate text-xs text-muted">
                  {gameFolders[id] || (ru ? "Не выбрано" : "Not selected")}
                </p>
              </div>
              <button
                onClick={() => void chooseFolder(id)}
                className="hub-button"
              >
                {ru ? "Выбрать" : "Browse"}
              </button>
            </div>
          ))}
        </div>
      </section>
      <section className="utility-section">
        <p className="font-semibold text-text">
          {ru ? "Документы" : "Legal"}
        </p>
        <div className="utility-folder-list">
          <div className="utility-row">
            <ExternalLink
              className="hub-button"
              url="https://ui-labs-portal.pages.dev/terms"
              ru={ru}
            >
              {ru ? "Условия использования" : "Terms of Service"}
            </ExternalLink>
            <ExternalLink
              className="hub-button"
              url="https://ui-labs-portal.pages.dev/privacy"
              ru={ru}
            >
              {ru ? "Политика конфиденциальности" : "Privacy Policy"}
            </ExternalLink>
          </div>
        </div>
      </section>
      {actionError && (
        <p role="alert" className="package-error">
          {actionError}
        </p>
      )}
      <button
        type="button"
        onClick={() => {
          setSettings({ ...defaults, language: currentLanguage });
          setLanguage(currentLanguage);
          setAnimations(defaults.animations);
        }}
        className="hub-button utility-reset"
      >
        {ru ? "Сбросить настройки" : "Reset settings"}
      </button>
    </div>
  );
}
export default SettingsPage;
