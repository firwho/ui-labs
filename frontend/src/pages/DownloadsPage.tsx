import "./utility.css";
import { useEffect } from "react";
import { Icon } from "../components/Icon";
import { useUIStore } from "../store/uiStore";
import { taskActive, usePackageStore } from "../store/packageStore";
import AccessNotice from "../components/AccessNotice";
import SectionHeading from "../components/SectionHeading";
const size = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;
export default function DownloadsPage() {
  const access = useUIStore((s) => s.profile.verified && s.profile.subscribed);
  return access ? <DownloadHistory /> : <AccessNotice section="downloads" />;
}

function DownloadHistory() {
  const {
    state,
    poll,
    cancel,
    install,
    installV1,
    copyAura,
    copied,
    copying,
    actionError,
    pendingInstall,
  } = usePackageStore();
  const ru = useUIStore((s) => s.language) === "Русский";
  useEffect(() => {
    void poll();
  }, [poll]);
  const task = state?.task;
  const active = taskActive(task?.phase);
  const busy = !!pendingInstall || active;
  return (
    <div className="utility-page utility-downloads">
      <SectionHeading
        title={ru ? "Загрузки" : "Downloads"}
        description={
          ru
            ? "Текущая задача и загруженные версии"
            : "Current task and downloaded releases"
        }
      />
      {actionError && (
        <p className="package-error" role="alert">
          {actionError}
        </p>
      )}
      {pendingInstall && (
        <p role="status">
          {ru ? "Подготовка загрузки…" : "Preparing download…"}
        </p>
      )}
      <section className="utility-section">
        <h2>{ru ? "Текущая задача" : "Current task"}</h2>
        {!task ? (
          <p>
            {ru
              ? "Активных загрузок нет. Выберите пакет в разделе «Мои сборки»."
              : "No active downloads. Choose a package in My builds."}
          </p>
        ) : (
          <div className="download-task">
            <div className="flex justify-between gap-4">
              <div>
                <strong>{task.name}</strong>
                <p role="status">{task.message}</p>
              </div>
              {active && task.phase !== "installing" && (
                <button className="hub-button" onClick={() => void cancel()}>
                  <Icon name="X" />
                  {ru ? "Отмена" : "Cancel"}
                </button>
              )}
            </div>
            <progress max={task.total || 1} value={task.received} />
            <div className="download-bytes">
              <span>
                {size(task.received)} / {size(task.total)}
              </span>
              <span>
                {Math.min(
                  100,
                  Math.round((task.received / (task.total || 1)) * 100),
                )}
                %
              </span>
            </div>
            {task.backup && (
              <p className="package-path">
                {ru ? "Резервная копия: " : "Backup: "}
                {task.backup}
              </p>
            )}
            {["error", "cancelled"].includes(task.phase) && (
              <button
                className="hub-button"
                disabled={busy}
                onClick={() => void install(task.packageId)}
              >
                {ru ? "Повторить" : "Retry"}
              </button>
            )}
          </div>
        )}
      </section>
      <section className="utility-section">
        <h2>{ru ? "Загруженные пакеты" : "Downloaded packages"}</h2>
        {!state?.installed?.length && (
          <p>
            {ru
              ? "Пакеты ещё не устанавливались."
              : "No packages have been installed yet."}
          </p>
        )}
        <div className="utility-receipts">
          {state?.installed?.map((receipt) => (
            <article
              className="utility-receipt"
              key={receipt.package.gameId + ":" + receipt.package.id}
            >
              <div>
                <strong>{receipt.package.name}</strong>
                <small>
                  v{receipt.package.version} /{" "}
                  {new Date(receipt.installedAt).toLocaleString(
                    ru ? "ru-RU" : "en-US",
                  )}
                </small>
                <p className="package-path">
                  {receipt.package.kind === "ui"
                    ? receipt.folder
                    : ru
                      ? "Готово к импорту через /wa"
                      : "Ready to import with /wa"}
                </p>
                {receipt.backup && (
                  <p className="package-path">
                    {ru ? "Резервная копия: " : "Backup: "}
                    {receipt.backup}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {receipt.package.kind === "aura" && (
                  <button
                    className="hub-button hub-button-gold"
                    disabled={copying !== ""}
                    onClick={() => void copyAura(receipt.package.id)}
                  >
                    <Icon name="Copy" />
                    {copied === receipt.package.id
                      ? ru
                        ? "Скопировано"
                        : "Copied"
                      : ru
                        ? "Копировать строку"
                        : "Copy string"}
                  </button>
                )}
                <button
                  className="hub-button"
                  disabled={busy}
                  onClick={() => {
                    if (receipt.versionId) {
                      void installV1(
                        receipt.package.id,
                        receipt.versionId,
                        receipt.package.gameId,
                        receipt.channel,
                      ).catch(() => {
                        /* Displayed via actionError. */
                      });
                    } else void install(receipt.package.id);
                  }}
                >
                  <Icon name="Download" />
                  {receipt.versionId
                    ? ru
                      ? "Переустановить"
                      : "Reinstall"
                    : ru
                      ? "Проверить и загрузить"
                      : "Check and download"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
