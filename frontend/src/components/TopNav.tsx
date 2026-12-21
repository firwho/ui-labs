import { Icon } from "./Icon";
import { useUIStore } from "../store/uiStore";
import { backFromCreator, useCatalogStore } from "../store/catalogStore";

const titles: Record<string, [string, string]> = {
  home: ["Build catalog", "Каталог сборок"],
  myBuilds: ["My builds", "Мои сборки"],
  games: ["Game library", "Библиотека"],
  weakauras: ["WeakAuras / CDM", "WeakAuras / CDM"],
  uipacks: ["UI Packs", "UI-паки"],
  details: ["Install UI", "Установка UI"],
  downloads: ["Downloads", "Загрузки"],
  news: ["News", "Новости"],
  account: ["Account", "Аккаунт"],
  settings: ["Settings", "Настройки"],
  profiles: ["Install UI", "Установка UI"],
  auras: ["WeakAuras / CDM", "WeakAuras / CDM"],
};

export default function TopNav() {
  const { activePage, setActivePage, language, setLanguage } = useUIStore();
  const ru = language === "Русский";
  const source = useCatalogStore((s) => s.source);
  const title = titles[activePage]?.[ru ? 1 : 0] || "UI Labs";
  return (
    <header className="hub-topnav">
      <div className="topnav-breadcrumb">
        {activePage === "creator" ? (
          <button
            className="build-back"
            onClick={() => setActivePage(backFromCreator())}
          >
            <Icon name="ArrowLeft" size={18} />
            {ru ? "Назад" : "Back"}
          </button>
        ) : activePage === "build" ? (
          <button className="build-back" onClick={() => setActivePage(source)}>
            <Icon name="ArrowLeft" size={18} />
            {source === "creator"
              ? ru
                ? "К креатору"
                : "Back to creator"
              : source === "myBuilds"
                ? ru
                  ? "К моим сборкам"
                  : "Back to my builds"
                : ru
                  ? "К каталогу"
                  : "Back to catalog"}
          </button>
        ) : activePage === "home" ||
          activePage === "myBuilds" ||
          activePage === "account" ||
          activePage === "settings" ||
          activePage === "news" ? (
          <h1 className="storefront-title">{title}</h1>
        ) : (
          <strong key={activePage} className="reveal-item">
            {title}
          </strong>
        )}
      </div>
      <div className="topnav-actions">
        {activePage !== "news" && (
          <button
            className="topnav-text-link"
            onClick={() => setActivePage("news")}
          >
            <span>{ru ? "Что нового" : "What’s new"}</span>
            <Icon name="ArrowUpRight" />
          </button>
        )}
        <div className="language-switch" aria-label={ru ? "Язык" : "Language"}>
          <button
            aria-pressed={!ru}
            onClick={() => setLanguage("English")}
            className={!ru ? "selected" : ""}
          >
            EN
          </button>
          <button
            aria-pressed={ru}
            onClick={() => setLanguage("Русский")}
            className={ru ? "selected" : ""}
          >
            RU
          </button>
        </div>
      </div>
    </header>
  );
}
