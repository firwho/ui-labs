import { goToCreator } from "../lib/creatorNavigation";
import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { ExternalLink } from "../components/ExternalLink";
import { Icon } from "../components/Icon";
import { Modal, Toast } from "../components/ui";
import { buildStates, type CatalogBuild } from "../data/storefront";
import { ChoosePackageGameFolder, nativeAvailable } from "../platform/desktop";
import { useCatalogStore } from "../store/catalogStore";
import { taskActive, usePackageStore } from "../store/packageStore";
import { useUIStore } from "../store/uiStore";
import { CreatorCover, CreatorAvatar } from "../components/CreatorArt";
import "./home.css";
import "./catalog.css";
import "./build.css";

function CreatorAccess({ build, ru }: { build: CatalogBuild; ru: boolean }) {
  const { author } = build;
  const { links } = author;
  const lang = ru ? "ru" : "en";
  const actions = [
    { label: "Discord", url: links.discord },
    ...(links.patreon ? [{ label: "Patreon", url: links.patreon }] : []),
    ...(links.boosty || author.id === "ui-labs"
      ? [{ label: "Boosty", url: links.boosty }]
      : []),
    ...(links.twitch || author.id === "ui-labs"
      ? [{ label: "Twitch", url: links.twitch }]
      : []),
    ...(author.id !== "ui-labs" && !links.patreon && !links.boosty
      ? [{ label: ru ? "Подписка" : "Membership", url: null }]
      : []),
    ...(build.cover.sourceUrl && build.cover.sourceUrl !== author.sourceUrl
      ? [
          {
            label: ru ? "Галерея автора" : "Creator gallery",
            url: build.cover.sourceUrl,
          },
        ]
      : []),
    ...(author.sourceUrl && !Object.values(links).includes(author.sourceUrl)
      ? [
          {
            label: ru ? "Страница автора" : "Creator page",
            url: author.sourceUrl,
          },
        ]
      : []),
  ];
  return (
    <section className="build-options">
      <h2>{ru ? "Доступ к сборке" : "Build access"}</h2>
      <p>{author.access[lang]}</p>
      {author.price && <strong>{author.price[lang]}</strong>}
      <div className="creator-access-links">
        {actions.map(({ label, url }) =>
          url ? (
            <ExternalLink key={label} className="build-link" url={url} ru={ru}>
              <Icon
                name={label === "Discord" ? "Discord" : "ArrowUpRight"}
                size={18}
              />
              {label}
            </ExternalLink>
          ) : (
            <span className="build-link" key={label} aria-disabled="true">
              {label} · {ru ? "Скоро" : "Coming soon"}
            </span>
          ),
        )}
      </div>
      {author.price && (
        <small>
          {ru
            ? "Цена с публичной страницы. Актуальные условия уточняйте у автора."
            : "Price from the public listing. Check current terms with the creator."}
        </small>
      )}
    </section>
  );
}

function HeroPreview({ build, ru }: { build: CatalogBuild; ru: boolean }) {
  const [zoom, setZoom] = useState(false);
  const [failed, setFailed] = useState(false);
  const src = build.cover.src;
  const lang = ru ? "ru" : "en";
  if (!src || failed) return <CreatorCover build={build} ru={ru} />;
  return (
    <>
      <button
        type="button"
        className="build-shot build-hero-shot"
        onClick={() => setZoom(true)}
        aria-label={
          (ru ? "Увеличить скриншот " : "Enlarge screenshot ") + build.name
        }
      >
        <img src={src} alt={build.name} onError={() => setFailed(true)} />
        <span>
          <Icon name="Maximize2" size={18} />
        </span>
      </button>
      {zoom && (
        <Modal
          open
          onOpenChange={setZoom}
          title={build.name + " · " + build.cover.caption[lang]}
        >
          <div className="aura-preview-full">
            <img src={src} alt={build.name} />
          </div>
        </Modal>
      )}
    </>
  );
}

function BuildFacts({ build, ru }: { build: CatalogBuild; ru: boolean }) {
  const lang = ru ? "ru" : "en";
  const rows = [
    [ru ? "Профили" : "Profiles", build.profiles?.[lang]],
    [ru ? "Разрешения" : "Resolutions", build.resolutions.join(" · ")],
    [
      ru ? "Установщик в игре" : "In-game installer",
      build.installer === null
        ? null
        : build.installer
          ? ru
            ? "Есть"
            : "Yes"
          : ru
            ? "Нет"
            : "No",
    ],
    [ru ? "Аддоны" : "Addons", build.addons.join(", ")],
  ];
  return (
    <section>
      <h2>{ru ? "О сборке" : "About this build"}</h2>
      <p>{build.description[lang]}</p>
      <dl className="creator-specs">
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
      </dl>
    </section>
  );
}

function DemoInstall({
  build,
  game,
  style,
  ru,
}: {
  build: CatalogBuild;
  game: CatalogBuild["game"];
  style: "Color" | "Dark";
  ru: boolean;
}) {
  const [review, setReview] = useState(false);
  const savedFolder = usePackageStore((s) => s.state?.folders?.[game.id]);
  const [folder, setFolder] = useState("");
  const path = folder || savedFolder;
  const action =
    build.status === "installed"
      ? ru
        ? "Переустановить"
        : "Reinstall"
      : buildStates(ru)[build.status].action;
  const chooseFolder = async () => {
    // Preview only: never persist sample settings in the real installer.
    try {
      const result = await open({
        directory: true,
        multiple: false,
        title: ru ? "Папка игры" : "Game folder",
      });
      if (typeof result === "string") setFolder(result);
    } catch {
      Toast.error(
        ru ? "Не удалось открыть выбор папки" : "Could not open folder picker",
      );
    }
  };
  return (
    <section className="build-options">
      <div className="build-section-heading">
        <h2>{ru ? "Установка" : "Installation"}</h2>
        <span>v{build.version}</span>
      </div>
      <p>
        {game.title} · DPS {style}
      </p>
      <button className="build-primary" onClick={() => setReview(true)}>
        <Icon
          name={build.status === "update" ? "RefreshCw" : "Download"}
          size={18}
        />
        {action}
      </button>
      <small>
        {ru
          ? "Предпросмотр без записи файлов"
          : "Preview only. No files will be written."}
      </small>
      <div className="build-path">
        <strong>{ru ? "Папка игры" : "Game folder"}</strong>
        {path && <p>{path}</p>}
        {nativeAvailable() ? (
          <button className="build-link" onClick={() => void chooseFolder()}>
            <Icon name="FolderOpen" size={18} />
            {path
              ? ru
                ? "Изменить папку"
                : "Change folder"
              : ru
                ? "Выбрать папку"
                : "Choose folder"}
          </button>
        ) : (
          <small>
            {ru
              ? "Выбор папки доступен в приложении."
              : "Choose a folder in the desktop app."}
          </small>
        )}
      </div>
      {review && (
        <Modal
          open
          onOpenChange={setReview}
          title={ru ? "Предпросмотр установки" : "Installation preview"}
        >
          <div className="build-confirm">
            <strong>
              {build.name} · v{build.version}
            </strong>
            <p>
              {game.title} · DPS {style}
            </p>
            <p>{path || (ru ? "Папка не выбрана" : "No folder selected")}</p>
            <p>
              {ru
                ? "Это демо-сборка. Пакет не опубликован, файлы и настройки игры не изменены."
                : "This sample is unpublished. No files or game settings were changed."}
            </p>
            <button className="build-primary" onClick={() => setReview(false)}>
              {ru ? "Вернуться к сборке" : "Back to build"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function LiveInstall({
  build,
  game,
  ru,
}: {
  build: CatalogBuild;
  game: CatalogBuild["game"];
  ru: boolean;
}) {
  const isAura = build.kind === "aura";
  const busy = usePackageStore(
    (s) => !!s.pendingInstall || taskActive(s.state?.task?.phase),
  );
  const installV1 = usePackageStore((s) => s.installV1);
  const copyAura = usePackageStore((s) => s.copyAura);
  const copying = usePackageStore((s) => s.copying);
  const copied = usePackageStore((s) => s.copied);
  const release = build.releases?.find((r) => r.gameId === game.id);
  const version = release?.version;
  const savedFolder = usePackageStore((s) => s.state?.folders?.[game.id]);
  const receipt = usePackageStore((s) =>
    s.state?.installed?.find(
      (item) =>
        item.package?.id === build.id &&
        item.package.gameId === game.id &&
        (isAura || item.folder === savedFolder),
    ),
  );
  const poll = usePackageStore((s) => s.poll);
  const hasRelease = Boolean(release?.id && version);
  const installedVersion = receipt?.package?.version;
  const hasUpdate = Boolean(
    hasRelease && installedVersion && installedVersion !== version,
  );
  const isUpToDate = Boolean(
    hasRelease && installedVersion && installedVersion === version,
  );

  const pickFolder = async () => {
    try {
      const picked = await ChoosePackageGameFolder(game.id);
      if (picked) await poll();
    } catch (error) {
      Toast.error(String(error));
    }
  };

  const handleInstall = async () => {
    if (!release || !hasRelease || busy) return;
    if (!nativeAvailable()) {
      Toast.info(
        ru
          ? "Установка доступна в настольном приложении UI Labs"
          : "Installation is available in the UI Labs desktop app",
      );
      return;
    }
    if (!isAura && !savedFolder) {
      await pickFolder();
      return;
    }
    try {
      const result = await installV1(build.id, release.id, game.id);
      if (result.phase === "completed") {
        Toast.success(
          isAura
            ? ru
              ? `Сборка ${build.name} v${result.version} загружена · скопируйте строку для /wa`
              : `${build.name} v${result.version} downloaded · copy the string for /wa`
            : ru
              ? `Сборка ${build.name} v${result.version} установлена · ${game.title}`
              : `${build.name} v${result.version} installed · ${game.title}`,
        );
      } else if (result.phase === "cancelled") {
        Toast.info(ru ? "Установка отменена" : "Installation cancelled");
      }
    } catch (error) {
      Toast.error(
        error instanceof Error
          ? error.message
          : String(
              error ||
                (ru ? "Не удалось установить сборку" : "Installation failed"),
            ),
      );
    }
  };

  return (
    <section className="build-options">
      <div className="build-section-heading">
        <h2>{ru ? "Установка" : "Installation"}</h2>
        {hasRelease && <span>v{version}</span>}
      </div>
      <p>
        {game.title}
        {build.style ? ` · DPS ${build.style}` : ""}
        {installedVersion
          ? ` · ${isAura ? (ru ? "Загружено" : "Downloaded") : ru ? "Установлено" : "Installed"} v${installedVersion}`
          : ""}
      </p>
      <button
        className="build-primary"
        disabled={!hasRelease || busy}
        onClick={() => void handleInstall()}
      >
        <Icon
          name={
            hasUpdate || build.status === "update" ? "RefreshCw" : "Download"
          }
          size={18}
        />
        {busy
          ? isAura
            ? ru
              ? "Загрузка..."
              : "Downloading..."
            : ru
              ? "Установка..."
              : "Installing..."
          : hasUpdate
            ? ru
              ? `Обновить до v${version}`
              : `Update to v${version}`
            : isUpToDate
              ? isAura
                ? ru
                  ? "Загрузить снова"
                  : "Download again"
                : ru
                  ? "Переустановить"
                  : "Reinstall"
              : hasRelease
                ? isAura
                  ? ru
                    ? "Загрузить"
                    : "Download"
                  : ru
                    ? "Установить"
                    : "Install"
                : ru
                  ? "Версия ещё не опубликована"
                  : "No release published yet"}
      </button>
      {isAura && receipt && (
        <button
          className="build-link"
          disabled={copying !== ""}
          onClick={() => void copyAura(build.id)}
        >
          <Icon name="Copy" size={18} />
          {copied === build.id
            ? ru
              ? "Скопировано"
              : "Copied"
            : ru
              ? "Копировать строку"
              : "Copy import string"}
        </button>
      )}
      <small>
        {hasRelease
          ? isAura
            ? ru
              ? "Проверка роли Discord выполняется автоматически. После загрузки скопируйте строку для /wa."
              : "Discord role check runs automatically. Copy the import string for /wa after downloading."
            : ru
              ? "Проверка роли Discord и резервная копия выполняются автоматически."
              : "Discord role check and backup run automatically."
          : ru
            ? "Для выбранной версии WoW пока нет опубликованного архива."
            : "No archive has been published for this WoW edition yet."}
      </small>
      {!isAura && (
        <div className="build-path">
          <strong>{ru ? "Папка игры" : "Game folder"}</strong>
          {savedFolder && <p>{savedFolder}</p>}
          {nativeAvailable() ? (
            <button
              className="build-link"
              disabled={busy}
              onClick={() => void pickFolder()}
            >
              <Icon name="FolderOpen" size={18} />
              {savedFolder
                ? ru
                  ? "Изменить папку"
                  : "Change folder"
                : ru
                  ? "Выбрать папку"
                  : "Choose folder"}
            </button>
          ) : (
            <small>
              {ru
                ? "Выбор папки доступен в приложении."
                : "Choose a folder in the desktop app."}
            </small>
          )}
        </div>
      )}
    </section>
  );
}

export default function BuildPage() {
  const id = useCatalogStore((s) => s.selected.id);
  return <BuildDetails key={id} />;
}

function BuildDetails() {
  const ru = useUIStore((s) => s.language === "Русский");
  const { selected: build, edition, source } = useCatalogStore();
  const [game, setGame] = useState(
    () =>
      (source === "home" && build.supported.find((g) => g.id === edition)) ||
      build.game,
  );
  const state = buildStates(ru)[build.status];

  return (
    <article className="storefront build-page" data-status={build.status}>
      <header className="build-hero">
        <HeroPreview build={build} ru={ru} />
        <div className="build-intro">
          <div className="build-flags">
            <span className="build-status">
              <Icon
                name={
                  build.status === "locked"
                    ? "ShieldCheck"
                    : build.status === "update"
                      ? "RefreshCw"
                      : "CheckCircle2"
                }
              />
              {state.label}
            </span>
            <span>
              {build.sample === false
                ? ru
                  ? "Живой каталог"
                  : "Live catalog"
                : ru
                  ? "Тестовые данные"
                  : "Test data"}
            </span>
          </div>
          <h1>{build.name}</h1>
          <button
            className="build-byline"
            onClick={() => goToCreator(build.author.id)}
          >
            <CreatorAvatar
              className="creator-emblem"
              author={build.author}
              ru={ru}
            />
            {ru ? "Автор" : "Creator"} <strong>{build.creator}</strong>
          </button>
          <div
            className="build-editions"
            role="group"
            aria-label={
              ru ? "Поддерживаемые версии WoW" : "Supported WoW editions"
            }
          >
            {!game && (
              <small>
                {ru ? "Версия игры не указана" : "Game edition unknown"}
              </small>
            )}
            {build.supported.map((item) => (
              <button
                key={item.id}
                aria-pressed={game?.id === item.id}
                onClick={() => setGame(item)}
              >
                <Icon name={game?.id === item.id ? "Check" : "Gamepad2"} />
                {item.title}
              </button>
            ))}
          </div>
        </div>
      </header>
      <div className="build-columns">
        <div className="build-main">
          <BuildFacts build={build} ru={ru} />
        </div>
        <aside className="build-side">
          {build.sample === false && game ? (
            <LiveInstall
              key={"live-" + game.id}
              build={build}
              game={game}
              ru={ru}
            />
          ) : (
            build.style &&
            game && (
              <DemoInstall
                key={"install-" + game.id}
                build={build}
                game={game}
                style={build.style}
                ru={ru}
              />
            )
          )}
          <CreatorAccess build={build} ru={ru} />
        </aside>
      </div>
    </article>
  );
}
