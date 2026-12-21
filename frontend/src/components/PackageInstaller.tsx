import { useEffect } from "react";
import { Icon } from "./Icon";
import { taskActive, usePackageStore } from "../store/packageStore";
import { useUIStore } from "../store/uiStore";

export function usePackageCatalog() {
  const load = usePackageStore((s) => s.loadCatalog);
  useEffect(() => {
    const catalog = usePackageStore.getState();
    if (!catalog.ready || Date.now() - catalog.loadedAt >= 60000) void load();
  }, [load]);
}

export function CatalogNotice() {
  const { loading, error, configured, packages, ready, loadCatalog } =
    usePackageStore();
  const ru = useUIStore((s) => s.language) === "Русский";
  return (
    <div className="catalog-notice" role="status">
      <span>
        {loading
          ? ru
            ? "Проверяем доступные версии…"
            : "Checking available releases…"
          : error ||
            (!ready
              ? ""
              : !configured
                ? ru
                  ? "Хранилище готовых паков ещё не подключено."
                  : "Package storage has not been connected yet."
                : packages.length === 0
                  ? ru
                    ? "Для вашей подписки пока нет опубликованных паков."
                    : "No packages have been published for your subscription yet."
                  : ru
                    ? `Доступно паков: ${packages.length}`
                    : `${packages.length} packages available`)}
      </span>
      <button
        className="hub-button hub-button-subtle"
        disabled={loading}
        onClick={() => void loadCatalog()}
      >
        <Icon name="RefreshCw" />
        {ru ? "Обновить" : "Refresh"}
      </button>
    </div>
  );
}

export default function PackageInstaller({
  gameId,
  kind,
  variant,
  className,
}: {
  gameId: string;
  kind: "ui" | "aura";
  variant?: string;
  className?: string;
}) {
  const {
    packages,
    state,
    install,
    copyAura,
    copying,
    copied,
    chooseFolder,
    pendingInstall,
  } = usePackageStore();
  const ru = useUIStore((s) => s.language) === "Русский";
  const candidates = packages.filter(
    (p) =>
      p.gameId === gameId &&
      p.kind === kind &&
      (kind === "ui" ? p.variant === variant : p.className === className),
  );
  const active = !!pendingInstall || taskActive(state?.task?.phase);
  if (candidates.length === 0)
    return (
      <span className="package-unpublished">
        {ru ? "Пак ещё не опубликован" : "Not published yet"}
      </span>
    );
  return (
    <div className="package-options">
      {candidates.map((pack) => {
        const receipt = state?.installed?.find(
          (r) =>
            r.package.id === pack.id &&
            (kind === "aura" || r.folder === state.folders?.[gameId]),
        );
        const current = receipt?.package.sha256 === pack.sha256;
        const sameTask =
          pendingInstall === pack.id ||
          (state?.task?.packageId === pack.id &&
            taskActive(state?.task?.phase));
        return (
          <div className="package-option" key={pack.id}>
            <div className="package-version">
              <strong>{pack.name}</strong>
              <span>
                v{pack.version}
                {current ? (ru ? " · Загружено" : " · Downloaded") : ""}
              </span>
            </div>
            {kind === "ui" && !state?.folders?.[gameId] ? (
              <button
                className="hub-button"
                disabled={active}
                onClick={() => void chooseFolder(gameId)}
              >
                <Icon name="FolderOpen" />
                {ru ? "Выбрать папку игры" : "Choose game folder"}
              </button>
            ) : (
              <button
                className="hub-button hub-button-gold"
                disabled={active}
                onClick={() => void install(pack.id)}
              >
                <Icon name="Download" />
                {sameTask
                  ? ru
                    ? "Загружаем…"
                    : "Downloading…"
                  : current
                    ? kind === "ui"
                      ? ru
                        ? "Переустановить"
                        : "Reinstall"
                      : ru
                        ? "Загрузить снова"
                        : "Download again"
                    : receipt
                      ? ru
                        ? "Обновить"
                        : "Update"
                      : ru
                        ? "Загрузить"
                        : "Download"}
              </button>
            )}
            {kind === "aura" && current && (
              <button
                className="hub-button"
                disabled={copying !== ""}
                onClick={() => void copyAura(pack.id)}
              >
                <Icon name="Copy" />
                {copied === pack.id
                  ? ru
                    ? "Скопировано"
                    : "Copied"
                  : ru
                    ? "Копировать строку"
                    : "Copy import string"}
              </button>
            )}
            {pack.instructions && (
              <p className="package-instructions">{pack.instructions}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function InstallActivity() {
  const { state, actionError } = usePackageStore();
  const setPage = useUIStore((s) => s.setActivePage);
  const task = state?.task;
  return (
    <>
      {actionError && (
        <p role="alert" className="package-error">
          {actionError}
        </p>
      )}
      {task && (
        <button
          className={`install-activity ${task.phase === "error" ? "has-error" : ""}`}
          onClick={() => setPage("downloads")}
        >
          <span>
            <strong>{task.name}</strong>
            <small>{task.message}</small>
          </span>
          <span>
            {taskActive(task.phase)
              ? `${Math.min(100, Math.round((task.received / (task.total || 1)) * 100))}%`
              : task.phase === "completed"
                ? "✓"
                : "→"}
          </span>
        </button>
      )}
    </>
  );
}
