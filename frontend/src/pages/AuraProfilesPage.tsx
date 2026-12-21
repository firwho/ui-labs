import { useState } from "react";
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
import "./catalog.css";

export default function AuraProfilesPage() {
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
    <div
      className={`catalog-page aura-library aura-showcase ${darkCards ? "dark-cards" : ""}`}
    >
      <nav
        className="aura-edition-tabs"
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
            <img src={edition.icon} alt="" />
            <span>{edition.title}</span>
          </button>
        ))}
      </nav>
      <header className="aura-edition-header">
        <div className="aura-edition-title">
          <img src={game.icon} alt="" />
          <div>
            <h1>{game.title}</h1>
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
        <div className="aura-edition-meta">
          <span>
            {ru ? "Формат импорта" : "Import format"}
            <strong>{format}</strong>
          </span>
          <span>
            {ru ? "Классы" : "Classes"}
            <strong>{classes.length}</strong>
          </span>
        </div>
      </header>
      <div className="aura-library-workbench">
        <section
          className="aura-class-index"
          aria-label={ru ? "Классы" : "Classes"}
        >
          <h2>{ru ? "Классы" : "Classes"}</h2>
          <div className="aura-toolbar">
            <label className="aura-search">
              <Icon name="Search" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={ru ? "Найти класс..." : "Find a class..."}
                aria-label={ru ? "Поиск класса" : "Search classes"}
              />
            </label>
            <button
              className="hub-button"
              aria-pressed={darkCards}
              onClick={() => setDarkCards(!darkCards)}
            >
              {ru ? "Вид" : "View"}: {darkCards ? "Dark" : "Color"}
            </button>
          </div>
          <div
            className="aura-class-rail"
            role="group"
            aria-label={ru ? "Выбор класса" : "Choose class"}
          >
            {filtered.map((c) => (
              <button
                key={c.id}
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
                  width={28}
                  height={28}
                />
                <span>{ru ? c.ru : c.name}</span>
              </button>
            ))}
            {!filtered.length && (
              <div className="catalog-empty">
                <p>{ru ? "Класс не найден" : "No classes found"}</p>
                <button className="hub-button" onClick={() => setQuery("")}>
                  {ru ? "Сбросить поиск" : "Clear search"}
                </button>
              </div>
            )}
          </div>
        </section>
        <div className="aura-showcase-workspace">
          <aside className="aura-detail">
            <div className="aura-detail-cover">
              <img src={art(current.id)} alt="" />
              <div>
                <span>
                  {game.title} / {format}
                </span>
                <h2>{classLabel}</h2>
              </div>
            </div>
            <div className="aura-detail-body">
              <h3>{ru ? "Специализация" : "Specialization"}</h3>
              <div
                className="aura-spec-list"
                role="group"
                aria-label={ru ? "Специализация" : "Specialization"}
              >
                {current.specs.map((spec) => (
                  <button
                    key={spec.name}
                    aria-pressed={selectedSpec?.name === spec.name}
                    onClick={() => {
                      setSpecName(spec.name);
                      setPreviewId(spec.name);
                    }}
                  >
                    <img src={spec.icon} alt="" width={28} height={28} />
                    <span>{specLabel(spec.name)}</span>
                  </button>
                ))}
              </div>
              <div className="aura-package-info">
                <h3>{ru ? "Классовый набор" : "Class collection"}</h3>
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
                  <>
                    <span className="aura-release-status">
                      {published
                        ? ru
                          ? "Есть публикации"
                          : "Releases available"
                        : ru
                          ? "Ожидает публикации"
                          : "Awaiting release"}
                    </span>
                    <PackageInstaller
                      gameId={game.id}
                      kind="aura"
                      className={current.id}
                    />
                  </>
                )}
              </div>
              {!cdm && (
                <FisheyeFaq
                  items={[
                    {
                      id: "import",
                      question: ru ? "Как импортировать" : "How to import",
                      answer: (
                        <ol className="aura-import-steps">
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
              )}
            </div>
          </aside>
          <AuraPreviewGallery
            key={`${game.id}:${current.id}`}
            items={previews}
            selectedId={previewId}
            onSelect={(id) => {
              setPreviewId(id);
              setSpecName(id === "overview" ? "" : id);
            }}
            label={`${classLabel} / ${format}`}
            ru={ru}
          />
        </div>
      </div>
      <CatalogNotice />
      <InstallActivity />
    </div>
  );
}
