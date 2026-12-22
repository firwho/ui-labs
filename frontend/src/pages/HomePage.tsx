import { useEffect, useLayoutEffect, useRef } from "react";
import BuildGrid from "../components/BuildGrid";
import { canOpenPage } from "../lib/shortcuts";
import { Icon } from "../components/Icon";
import { CatalogFilters, CatalogSort } from "../components/CatalogFilters";
import { filterBuilds, sampleBuilds } from "../data/storefront";
import { useUIStore } from "../store/uiStore";
import {
  useCatalogStore,
  resetCatalog,
  loadLiveCatalog,
} from "../store/catalogStore";
import "./home.css";

export default function HomePage() {
  const ru = useUIStore((s) => s.language === "Русский");
  const guest = useUIStore((s) => s.authReady && !s.profile.connected);
  const pending = useUIStore((s) => s.profile.loginPending);
  const setActivePage = useUIStore((s) => s.setActivePage);
  const { query, edition, filters, liveBuilds } = useCatalogStore();
  const catalogBuilds = liveBuilds ?? sampleBuilds;
  useEffect(() => {
    void loadLiveCatalog();
  }, []);
  const catalog = useRef<HTMLDivElement>(null);
  const previous = useRef({ query, edition, filters });
  useLayoutEffect(() => {
    if (
      previous.current.query !== query ||
      previous.current.edition !== edition ||
      previous.current.filters !== filters
    ) {
      catalog.current?.closest("main")?.scrollTo({ top: 0 });
      previous.current = { query, edition, filters };
    }
  }, [query, edition, filters]);
  const results = filterBuilds(catalogBuilds, query, edition, filters);
  const subscribed = useUIStore(
    (s) => s.profile.verified && s.profile.subscribed,
  );
  const openGameDetails = useUIStore((s) => s.openGameDetails);
  const openAuraProfiles = useUIStore((s) => s.openAuraProfiles);

  return (
    <div ref={catalog} className="storefront">
      <CatalogFilters ru={ru} />
      {canOpenPage("games", subscribed) && (
        <div className="catalog-tools">
          <button
            onClick={() =>
              edition === "all"
                ? setActivePage("games")
                : openGameDetails(edition)
            }
          >
            <Icon name="FolderOpen" size={18} />
            {ru ? "Версии и установка UI" : "Editions and UI setup"}
          </button>
          <button
            onClick={() =>
              edition === "all"
                ? setActivePage("weakauras")
                : openAuraProfiles(edition)
            }
          >
            <Icon name="WandSparkles" size={18} />
            {ru ? "Классовые ауры и CDM" : "Class auras and CDM"}
          </button>
        </div>
      )}
      {guest && (
        <aside className="storefront-login">
          <Icon name="Discord" size={24} aria-hidden />
          <span>
            {pending
              ? ru
                ? "Завершите вход в браузере."
                : "Complete sign-in in your browser."
              : ru
                ? "Войдите через Discord, чтобы проверить доступ к сборкам."
                : "Sign in with Discord to check which builds you can access."}
          </span>
          <button onClick={() => setActivePage("account")}>
            {pending
              ? ru
                ? "Аккаунт"
                : "Account"
              : ru
                ? "Подключить Discord"
                : "Connect Discord"}
            <Icon name="ChevronRight" />
          </button>
        </aside>
      )}
      <div className="storefront-summary cf-bottom">
        <span role="status">
          {ru ? "Найдено" : "Found"} {results.length} {ru ? "из" : "of"}{" "}
          {catalogBuilds.length}
        </span>
        <span>
          {liveBuilds
            ? ru
              ? "Каталог UI Labs"
              : "UI Labs catalog"
            : ru
              ? "Сборки и статусы для примера"
              : "Sample builds and statuses"}
        </span>
        <CatalogSort ru={ru} />
      </div>
      {results.length === 0 ? (
        <div className="storefront-empty">
          <Icon name="Search" size={32} />
          <h2>{ru ? "Сборки не найдены" : "No builds found"}</h2>
          <p>
            {ru
              ? "Попробуйте убрать часть фильтров или очистить поиск."
              : "Remove some filters or clear your search."}
          </p>
          <button onClick={resetCatalog}>
            {ru ? "Сбросить всё" : "Reset all"}
          </button>
        </div>
      ) : (
        <BuildGrid results={results} source="home" />
      )}
    </div>
  );
}
