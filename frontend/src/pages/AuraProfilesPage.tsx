import { useState, type ReactNode } from "react";
import { Icon } from "../components/Icon";
import { games } from "../data/mockData";
import { classesForEdition } from "../data/auraClasses";
import { auraPreviews } from "../data/auraPreviews";
import { classArtwork } from "../data/classArtwork";
import { classIcon } from "../data/classIcons";
import { useUIStore } from "../store/uiStore";
import { usePackageStore } from "../store/packageStore";
import AuraPreviewGallery from "../components/AuraPreviewGallery";
import FisheyeFaq from "../components/motion/FisheyeFaq";
import PackageInstaller, {
  CatalogNotice,
  InstallActivity,
  usePackageCatalog,
} from "../components/PackageInstaller";
import "./home.css";
import "./auras.css";

export default function AuraProfilesPage({
  creatorSection,
}: {
  creatorSection?: ReactNode;
} = {}) {
  const { selectedAuraGameId, selectAuraGame, language } = useUIStore();
  const packages = usePackageStore((s) => s.packages);
  const [classId, setClassId] = useState("Warlock");
  const [specName, setSpecName] = useState("");
  const [previewId, setPreviewId] = useState("overview");
  const [query, setQuery] = useState("");
  const [darkCards, setDarkCards] = useState(false);
  const ru = language === "Русский";
  const game = games.find((g) => g.id === selectedAuraGameId) ?? games[0];
  const cdm = ["midnight", "forever-classic"].includes(game.id);
  const format = cdm ? "CDM" : "WeakAuras";
  const classes = classesForEdition(game.id);
  const current = classes.find((c) => c.id === classId) ?? classes[0];
  const selectedSpec = current.specs.find((s) => s.name === specName);
  const previews = auraPreviews(game.id, current.id, ru);
  const classLabel = ru ? current.ru : current.name;
  const filtered = classes.filter((c) =>
    `${c.name} ${c.ru}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const art = (id: string) => classArtwork[`${game.id}:${id}`] ?? game.art;
  const published = packages.filter(
    (p) =>
      p.gameId === game.id && p.kind === "aura" && p.className === current.id,
  ).length;
  const specLabel = (name: string) =>
    name === "Combat / Outlaw"
      ? game.id === "midnight"
        ? "Outlaw"
        : "Combat"
      : name;
  usePackageCatalog();
  return (
    <div className={`storefront wa-page ${darkCards ? "wa-dark-stage" : ""}`}>
      <nav
        className="wa-editions"
        aria-label={ru ? "Дополнение WoW" : "WoW expansion"}
      >
        {games.map((edition) => (
          <button
            key={edition.id}
            aria-current={edition.id === game.id ? "page" : undefined}
            onClick={() => {
              selectAuraGame(edition.id);
              setQuery("");
              setSpecName("");
              setPreviewId("overview");
            }}
          >
            <img src={edition.icon} alt="" width={18} height={18} />
            <span>{edition.title}</span>
          </button>
        ))}
      </nav>
      <header className="wa-hero">
        <div className="wa-hero-main">
          <img src={game.icon} alt="" width={44} height={44} />
          <div>
            <h2>{game.title}</h2>
            <p>
              {cdm
                ? ru
                  ? "CDM-импорты для вашего класса. Выберите специализацию и посмотрите, как выглядит набор."
                  : "CDM imports for your class. Choose a specialization and explore the collection."
                : ru
                  ? "Классовые ауры в деталях. Общий вид, специализации и импорт для вашей версии WoW."
                  : "Explore your class auras. Overview, specializations and imports for your WoW edition."}
            </p>
          </div>
        </div>
        <div className="wa-hero-badges">
          <span className={`wa-pill ${cdm ? "wa-pill-cdm" : "wa-pill-format"}`}>
            <Icon name={cdm ? "Layers3" : "Sparkles"} size={14} />
            {format}
          </span>
          <span className="wa-pill">
            {ru ? `Классы: ${classes.length}` : `${classes.length} classes`}
          </span>
        </div>
      </header>
      {creatorSection}
      <section className="wa-class-bar" aria-label={ru ? "Классы" : "Classes"}>
        <div className="wa-class-bar-head">
          <div className="wa-class-bar-title">
            <h3>{ru ? "Классы" : "Classes"}</h3>
            <span>{filtered.length}</span>
          </div>
          <label className="wa-search">
            <Icon name="Search" size={14} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ru ? "Найти класс..." : "Find a class..."}
              aria-label={ru ? "Поиск класса" : "Search classes"}
            />
            {query && (
              <button
                type="button"
                className="wa-search-clear"
                aria-label={ru ? "Сбросить поиск" : "Clear search"}
                onClick={() => setQuery("")}
              >
                <Icon name="X" size={14} />
              </button>
            )}
          </label>
        </div>
        <div
          className="wa-class-grid"
          role="group"
          aria-label={ru ? "Выбор класса" : "Choose class"}
        >
          {filtered.map((c) => (
            <button
              key={c.id}
              className="wa-class-chip"
              data-class={c.id}
              aria-pressed={c.id === current.id}
              onClick={() => {
                setClassId(c.id);
                setSpecName("");
                setPreviewId("overview");
              }}
            >
              <img
                src={classIcon(c.id)}
                alt=""
                loading="lazy"
                width={24}
                height={24}
              />
              <span>{ru ? c.ru : c.name}</span>
            </button>
          ))}
          {!filtered.length && (
            <div className="wa-class-empty">
              <span>{ru ? "Класс не найден" : "No classes found"}</span>
              <button
                type="button"
                className="wa-btn-secondary"
                onClick={() => setQuery("")}
              >
                {ru ? "Сбросить поиск" : "Clear search"}
              </button>
            </div>
          )}
        </div>
      </section>
      <div className="wa-workspace">
        <div className="wa-stage-card">
          <AuraPreviewGallery
            key={`${game.id}:${current.id}`}
            items={previews}
            selectedId={previewId}
            onSelect={(id) => {
              setPreviewId(id);
              setSpecName(id === "overview" ? "" : id);
            }}
            label={classLabel}
            subtitle={`${game.title} · ${format}`}
            classIconSrc={classIcon(current.id)}
            backdropArt={art(current.id)}
            ru={ru}
            headerExtra={
              <button
                type="button"
                className="wa-backdrop-toggle"
                aria-pressed={darkCards}
                onClick={() => setDarkCards(!darkCards)}
              >
                <Icon name={darkCards ? "Moon" : "Palette"} size={14} />
                {darkCards
                  ? ru
                    ? "Тёмный фон"
                    : "Dark stage"
                  : ru
                    ? "Обычный фон"
                    : "Default stage"}
              </button>
            }
          />
        </div>
        <aside className="wa-side">
          <div className="wa-detail-card">
            <div className="wa-cover">
              <img src={art(current.id)} alt="" />
              <div className="wa-cover-overlay">
                <span>
                  {game.title} · {format}
                </span>
                <h3>{classLabel}</h3>
              </div>
            </div>
            <div>
              <h3 className="wa-section-label">
                {ru ? "Специализация" : "Specialization"}
              </h3>
              <div
                className="wa-spec-list"
                role="group"
                aria-label={ru ? "Специализация" : "Specialization"}
              >
                {current.specs.map((spec) => {
                  const isSelected = selectedSpec?.name === spec.name;
                  return (
                    <button
                      key={spec.name}
                      aria-pressed={isSelected}
                      onClick={() => {
                        if (isSelected) {
                          setSpecName("");
                          setPreviewId("overview");
                        } else {
                          setSpecName(spec.name);
                          setPreviewId(spec.name);
                        }
                      }}
                    >
                      <img src={spec.icon} alt="" width={26} height={26} />
                      <span>{specLabel(spec.name)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="wa-package">
              <div className="wa-package-head">
                <h3 className="wa-section-label">
                  {ru ? "Классовый набор" : "Class collection"}
                </h3>
                <span
                  className={`wa-pill ${
                    cdm
                      ? "wa-pill-cdm"
                      : published > 0
                        ? "wa-pill-ready"
                        : ""
                  }`}
                >
                  {cdm
                    ? ru
                      ? "Скоро"
                      : "Soon"
                    : published > 0
                      ? ru
                        ? "Доступен"
                        : "Available"
                      : ru
                        ? "Ожидается"
                        : "Pending"}
                </span>
              </div>
              <p>
                {cdm
                  ? ru
                    ? "Готовим поддержку CDM-импортов. Загрузка станет доступна после подключения формата и публикации файлов."
                    : "CDM import support is being prepared. Downloads will be available once the format is connected and files are published."
                  : ru
                    ? "Специализация меняет предпросмотр. Загрузка содержит опубликованный набор класса."
                    : "Specialization changes the preview. Downloads contain the published class collection."}
              </p>
              {cdm ? (
                <span className="package-unpublished">
                  {ru ? "CDM-импорт готовится" : "CDM imports coming soon"}
                </span>
              ) : (
                <PackageInstaller
                  gameId={game.id}
                  kind="aura"
                  className={current.id}
                />
              )}
            </div>
          </div>
          {!cdm && (
            <div className="wa-faq-card">
              <FisheyeFaq
                items={[
                  {
                    id: "import",
                    question: ru ? "Как импортировать" : "How to import",
                    answer: (
                      <ol className="wa-import-steps">
                        <li>
                          {ru
                            ? "Загрузите набор и скопируйте строку."
                            : "Download the collection and copy its string."}
                        </li>
                        <li>
                          {ru
                            ? "В игре откройте /wa и выберите Импорт."
                            : "In game, open /wa and choose Import."}
                        </li>
                        <li>
                          {ru
                            ? "Проверьте содержимое и подтвердите импорт."
                            : "Review the contents and confirm the import."}
                        </li>
                      </ol>
                    ),
                  },
                ]}
              />
            </div>
          )}
        </aside>
      </div>
      <CatalogNotice />
      <InstallActivity />
    </div>
  );
}
