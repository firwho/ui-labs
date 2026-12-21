import { useMemo, useState } from "react";
import { Icon } from "../components/Icon";
import { games } from "../data/mockData";
import { useUIStore } from "../store/uiStore";
import { usePackageStore } from "../store/packageStore";
import { Input } from "../components/ui";
import "./games.css";

type Filter = "all" | "classic" | "private" | "retail" | "configured";
const edition = (id: string) =>
  id === "wrath-classic" ? "private" : id === "midnight" ? "retail" : "classic";
const summaries: Record<string, [string, string]> = {
  "tbc-anniversary": [
    "Ваш UI для приключений в Запределье.",
    "Your interface for adventures beyond the Dark Portal.",
  ],
  "wrath-classic": [
    "Интерфейс и классовые ауры для частных серверов WotLK.",
    "Interfaces and class auras for WotLK private servers.",
  ],
  "mists-of-pandaria": [
    "Всё для вашего интерфейса в Пандарии.",
    "Everything for your interface in Pandaria.",
  ],
  midnight: [
    "Паки и ауры для следующей главы World of Warcraft.",
    "Packs and auras for your next World of Warcraft chapter.",
  ],
  "forever-classic": [
    "Классический Азерот. Ваш привычный интерфейс.",
    "The original Azeroth. An interface that feels like home.",
  ],
};
export default function LibraryPage() {
  const { openGameDetails, openAuraProfiles, setActivePage, language } =
    useUIStore();
  const { state, chooseFolder, actionError } = usePackageStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [choosing, setChoosing] = useState("");
  const ru = language === "Русский";
  const t = (r: string, e: string) => (ru ? r : e);
  const filtered = useMemo(
    () =>
      games.filter((game) => {
        const matches =
          filter === "all" ||
          (filter === "configured"
            ? !!state?.folders?.[game.id]
            : edition(game.id) === filter);
        const text =
          `${game.title} ${game.id === "wrath-classic" ? "wrath wotlk лич нордскол private" : game.id === "forever-classic" ? "forever classic классик" : game.subtitle}`.toLowerCase();
        return matches && text.includes(query.trim().toLowerCase());
      }),
    [query, filter, state?.folders],
  );
  const filters: { id: Filter; title: string }[] = [
    { id: "all", title: t("Все версии", "All editions") },
    { id: "classic", title: "Classic" },
    { id: "private", title: "Private" },
    { id: "retail", title: "Retail" },
    { id: "configured", title: t("Папка выбрана", "Folder configured") },
  ];
  const selectFolder = async (id: string) => {
    setChoosing(id);
    try {
      await chooseFolder(id);
    } finally {
      setChoosing("");
    }
  };
  return (
    <div className="fh-games-v2">
      <header className="fh-games-heading fh-games-enter">
        <div>
          <h1>{t("Игры", "Games")}</h1>
          <p>
            {t(
              "Выберите версию WoW. Найдите свой интерфейс и ауры.",
              "Choose a WoW edition. Find your interface and class auras.",
            )}
          </p>
        </div>
        <button
          className="fh-games-settings"
          onClick={() => setActivePage("settings")}
        >
          <Icon name="FolderOpen" />
          {t("Папки игр", "Game folders")}
          <Icon name="ArrowUpRight" />
        </button>
      </header>
      <section
        className="fh-games-toolbar fh-games-enter"
        aria-label={t("Поиск и фильтры игр", "Game search and filters")}
      >
        <div className="fh-games-search">
          <Icon name="Search" />
          <Input
            aria-label={t("Найти версию WoW", "Find a WoW edition")}
            placeholder={t("Найти версию WoW…", "Find a WoW edition…")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              aria-label={t("Очистить поиск", "Clear search")}
              onClick={() => setQuery("")}
            >
              <Icon name="X" />
            </button>
          )}
        </div>
        <div className="fh-games-filters">
          {filters.map((item) => (
            <button
              key={item.id}
              aria-pressed={filter === item.id}
              className={filter === item.id ? "is-active" : ""}
              onClick={() => setFilter(item.id)}
            >
              {item.title}
            </button>
          ))}
        </div>
      </section>
      <div className="fh-games-caption">
        <span>
          {t(
            `Показано ${filtered.length} из ${games.length}`,
            `Showing ${filtered.length} of ${games.length}`,
          )}
        </span>
        <span>
          {state
            ? t(
                "Состояние установки - с этого компьютера",
                "Installation status from this computer",
              )
            : t(
                "Локальные данные ещё не получены",
                "Local installation data is not available yet",
              )}
        </span>
      </div>
      {actionError && (
        <p className="fh-games-error" role="alert">
          {actionError}
        </p>
      )}
      <section
        className="fh-games-library-grid"
        aria-label={t("Версии World of Warcraft", "World of Warcraft editions")}
      >
        {filtered.map((game) => {
          const folder = state?.folders?.[game.id];
          const receipts =
            state?.installed?.filter(
              (receipt) => receipt.package.gameId === game.id,
            ) ?? [];
          const ui = receipts.filter(
            (receipt) =>
              receipt.package.kind === "ui" &&
              !!folder &&
              receipt.folder === folder,
          );
          const auras = receipts.filter(
            (receipt) => receipt.package.kind === "aura",
          );
          const latest = [...ui].sort(
            (a, b) => b.installedAt - a.installedAt,
          )[0];
          const type = edition(game.id);
          return (
            <article
              className="fh-games-edition-card fh-games-enter"
              key={game.id}
            >
              <button
                className="fh-games-card-image"
                onClick={() => openGameDetails(game.id)}
                aria-label={`${t("UI-паки для", "UI packs for")} ${game.title}`}
              >
                <img className="fh-games-art" src={game.art} alt="" />
                <span className="fh-games-art-gradient" />
                <span
                  className={`fh-games-edition-label fh-games-edition-${type}`}
                >
                  {type === "private"
                    ? "Private server"
                    : type === "retail"
                      ? "Retail"
                      : "Classic"}
                </span>
                <span className="fh-games-art-link">
                  <Icon name="ArrowUpRight" />
                </span>
                <img src={game.icon} alt="" className="fh-games-card-icon" />
              </button>
              <div className="fh-games-card-content">
                <div className="fh-games-card-title">
                  <h2>{game.title}</h2>
                  {game.id === "forever-classic" && <span>Classic</span>}
                </div>
                <p className="fh-games-description">
                  {summaries[game.id][ru ? 0 : 1]}
                </p>
                <div
                  className={`fh-games-folder-status ${folder ? "is-configured" : ""}`}
                >
                  <span>
                    {folder ? (
                      <Icon name="Check" />
                    ) : (
                      <Icon name="FolderOpen" />
                    )}
                  </span>
                  <span>
                    {!state
                      ? t(
                          "Состояние ещё не получено",
                          "Status not available yet",
                        )
                      : folder
                        ? t("Папка игры настроена", "Game folder configured")
                        : t(
                            "Сначала выберите папку игры",
                            "Choose your game folder to get started",
                          )}
                  </span>
                </div>
                <dl className="fh-games-install-summary">
                  <div>
                    <dt>{t("UI установлено", "UI installed")}</dt>
                    <dd>{state ? ui.length : "-"}</dd>
                  </div>
                  <div>
                    <dt>{t("Аур загружено", "Auras downloaded")}</dt>
                    <dd>{state ? auras.length : "-"}</dd>
                  </div>
                </dl>
                <div className="fh-games-card-actions">
                  <button
                    className="fh-games-ui-button"
                    onClick={() => openGameDetails(game.id)}
                  >
                    {t("UI-паки", "UI packs")}
                    <Icon name="ArrowRight" />
                  </button>
                  <button
                    className="fh-games-auras-button"
                    onClick={() => openAuraProfiles(game.id)}
                  >
                    Class Auras / CDM
                    <Icon name="ArrowUpRight" />
                  </button>
                </div>
                <div className="fh-games-card-footer">
                  <span>
                    {latest
                      ? `${latest.package.variant === "dark" ? "DPS Dark" : "DPS Color"} / v${latest.package.version}`
                      : "DPS Color / Dark"}
                  </span>
                  <button
                    onClick={() => void selectFolder(game.id)}
                    disabled={!!choosing}
                    aria-label={`${folder ? t("Изменить папку", "Change folder") : t("Выбрать папку", "Choose folder")}: ${game.title}`}
                  >
                    {choosing === game.id ? (
                      <Icon
                        name="LoaderCircle"
                        className="fh-games-folder-spinner"
                      />
                    ) : (
                      <Icon name="FolderOpen" />
                    )}
                    <span>
                      {folder
                        ? t("Изменить папку", "Change folder")
                        : t("Выбрать папку", "Choose folder")}
                    </span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
      {!filtered.length && (
        <section className="fh-games-empty">
          <span>
            <Icon name="Gamepad2" size={28} />
          </span>
          <h2>{t("Ничего не найдено", "No matching editions")}</h2>
          <p>
            {filter === "configured"
              ? t(
                  "Настройте папку игры или выберите другой фильтр.",
                  "Configure a game folder or choose another filter.",
                )
              : t(
                  "Попробуйте другое название или сбросьте фильтры.",
                  "Try another name or reset the filters.",
                )}
          </p>
          <button
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
          >
            {t("Показать все версии", "Show all editions")}
            <Icon name="ArrowRight" />
          </button>
        </section>
      )}
      <aside className="fh-games-help fh-games-enter">
        <span className="fh-games-help-icon">
          <Icon name="FolderOpen" />
        </span>
        <div>
          <h2>
            {t(
              "Одна версия - одна папка игры",
              "A separate folder for each edition",
            )}
          </h2>
          <p>
            {t(
              "Укажите папку с WoW.exe, например _retail_ или _classic_. Лаунчер будет устанавливать UI именно туда. Загруженные ауры импортируются в игре.",
              "Choose the folder containing WoW.exe, such as _retail_ or _classic_. UI packs will be installed there. Downloaded auras are imported in game.",
            )}
          </p>
        </div>
        <button onClick={() => setActivePage("settings")}>
          {t("Настроить", "Set up")}
          <Icon name="ArrowUpRight" />
        </button>
      </aside>
    </div>
  );
}
