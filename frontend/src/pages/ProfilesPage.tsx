import { Icon } from "../components/Icon";
import { games } from "../data/mockData";
import { useUIStore } from "../store/uiStore";
import { taskActive, usePackageStore } from "../store/packageStore";
import SectionHeading from "../components/SectionHeading";
import EditionPicker from "../components/EditionPicker";
import { useState } from "react";
import { Modal } from "../components/ui";
import colorScreenshot from "../assets/catalog/user/ui-dps-color.png";
import darkScreenshot from "../assets/catalog/user/ui-dps-dark.png";
import BeforeAfter from "../components/motion/BeforeAfter";
import PackageInstaller, {
  CatalogNotice,
  InstallActivity,
  usePackageCatalog,
} from "../components/PackageInstaller";
import "./catalog.css";
export default function ProfilesPage({
  fromGame = false,
}: {
  fromGame?: boolean;
}) {
  const {
    selectedPackId,
    selectedGameId,
    selectInstallGame,
    selectInstallVariant,
    setActivePage,
    openAuraProfiles,
    language,
  } = useUIStore();
  const { state, chooseFolder, pendingInstall } = usePackageStore();
  const ru = language === "Русский";
  const [previewOpen, setPreviewOpen] = useState(false);
  const game = games.find((g) => g.id === selectedGameId) ?? games[0];
  const variant = selectedPackId === "ui-dps-dark" ? "dark" : "color";
  const folder = state?.folders?.[game.id];
  const busy = !!pendingInstall || taskActive(state?.task?.phase);
  usePackageCatalog();
  return (
    <div className="catalog-page installation-page">
      <div className="catalog-page-heading">
        <SectionHeading
          title={ru ? "Установка UI-пака" : "Install a UI pack"}
          description={
            ru
              ? "Выберите версию WoW и оформление DPS-пака."
              : "Choose your WoW edition and DPS pack style."
          }
        />
        {fromGame && (
          <button className="hub-button" onClick={() => setActivePage("games")}>
            <Icon name="ArrowLeft" />
            {ru ? "Все игры" : "All games"}
          </button>
        )}
      </div>
      <div className="install-workbench">
        <section className="install-edition-index">
          <div className="install-step-heading">
            <h2>{ru ? "Версия игры" : "Game edition"}</h2>
          </div>
          <EditionPicker value={game.id} onChange={selectInstallGame} />
        </section>
        <div className="install-workspace">
          <section className="install-step">
            <div className="install-step-heading">
              <h2>{ru ? "Оформление" : "Appearance"}</h2>
              <small>
                {ru
                  ? "Не меняет тему приложения"
                  : "Independent of the app theme"}
              </small>
            </div>
            <div className="install-styles">
              {(["color", "dark"] as const).map((style) => (
                <button
                  className="install-style"
                  key={style}
                  aria-pressed={variant === style}
                  onClick={() => selectInstallVariant(style)}
                >
                  <img
                    className="install-style-screenshot"
                    src={style === "dark" ? darkScreenshot : colorScreenshot}
                    alt={`UI Labs · DPS ${style === "dark" ? "Dark" : "Color"}`}
                  />
                  <div className="install-style-body">
                    <div>
                      <h3>DPS {style === "dark" ? "Dark" : "Color"}</h3>
                      <span className="install-selected" aria-hidden="true">
                        {variant === style ? (ru ? "Выбрано" : "Selected") : ""}
                      </span>
                    </div>
                    <p>
                      {style === "dark"
                        ? ru
                          ? "Нейтральные панели. Чёткая иерархия. Меньше визуального шума."
                          : "Neutral panels. Clear hierarchy. Less visual noise."
                        : ru
                          ? "Цветовые ориентиры. Быстрое распознавание элементов боя."
                          : "Color cues. Recognize combat elements at a glance."}
                    </p>
                    <small>
                      {ru
                        ? "Общий скриншот оформления для всех версий"
                        : "Shared style screenshot for all editions"}
                    </small>
                  </div>
                </button>
              ))}
            </div>
            <button className="hub-button" onClick={() => setPreviewOpen(true)}>
              {ru ? "Увеличить скриншот" : "Enlarge screenshot"} - DPS{" "}
              {variant === "dark" ? "Dark" : "Color"}
            </button>
            <Modal
              open={previewOpen}
              onOpenChange={setPreviewOpen}
              title={`UI Labs · DPS ${variant === "dark" ? "Dark" : "Color"}`}
            >
              <div className="aura-preview-full">
                <img
                  src={variant === "dark" ? darkScreenshot : colorScreenshot}
                  alt={`UI Labs · DPS ${variant === "dark" ? "Dark" : "Color"}`}
                />
              </div>
            </Modal>
            <BeforeAfter
              image={colorScreenshot}
              imageB={darkScreenshot}
              labelA="DPS Color"
              labelB="DPS Dark"
              errorLabel={
                ru ? "Не удалось загрузить изображение" : "Image unavailable"
              }
              label={
                ru
                  ? "Сравнить оформление - перетащите границу или используйте стрелки ползунка"
                  : "Compare styles - drag the divider or use the slider arrow keys"
              }
            />
            <div className="install-guidance">
              <h3>{ru ? "Перед установкой" : "Before installing"}</h3>
              <p>
                {ru
                  ? "Закройте WoW. Заменяемые аддоны сохранятся в резервной копии. Настройки WTF останутся без изменений."
                  : "Close WoW. Replaced addons are backed up. Your WTF settings are preserved."}
              </p>
            </div>
          </section>
          <aside className="install-summary">
            <div className="install-summary-art">
              <img src={game.art} alt="" />
              <span>{game.title}</span>
            </div>
            <div className="install-summary-body">
              <div className="install-step-heading">
                <h2>{ru ? "Установка" : "Installation"}</h2>
              </div>
              <h3>DPS {variant === "dark" ? "Dark" : "Color"}</h3>
              <label>{ru ? "Папка игры" : "Game folder"}</label>
              <p className="install-folder">
                {folder || (ru ? "Папка ещё не выбрана" : "No folder selected")}
              </p>
              <button
                className="hub-button install-folder-button"
                disabled={busy}
                onClick={() => void chooseFolder(game.id)}
              >
                <Icon name="FolderOpen" />
                {folder
                  ? ru
                    ? "Изменить папку"
                    : "Change folder"
                  : ru
                    ? "Выбрать папку"
                    : "Choose folder"}
              </button>
              <div className="install-release" aria-live="polite">
                <PackageInstaller
                  gameId={game.id}
                  kind="ui"
                  variant={variant}
                />
              </div>
              <button
                className="install-related"
                onClick={() => openAuraProfiles(game.id)}
              >
                {ru ? "Ауры для этой версии" : "Auras for this edition"}
                <Icon name="ArrowUpRight" />
              </button>
            </div>
          </aside>
        </div>
      </div>
      <CatalogNotice />
      <InstallActivity />
    </div>
  );
}
