import { useUIStore } from "../store/uiStore";
import { Icon } from "./Icon";

export default function AccessNotice({
  section,
}: {
  section: "downloads" | "myBuilds";
}) {
  const ru = useUIStore((s) => s.language === "Русский");
  const ready = useUIStore((s) => s.authReady);
  const connected = useUIStore((s) => s.profile.connected);
  const setPage = useUIStore((s) => s.setActivePage);
  const downloads = section === "downloads";
  return (
    <div className="storefront access-notice">
      <Icon name={downloads ? "Download" : "Layers3"} size={32} />
      <h2>
        {downloads
          ? ru
            ? "Загрузки"
            : "Downloads"
          : ru
            ? "Сборки по вашим ролям"
            : "Builds for your roles"}
      </h2>
      <p role="status">
        {!ready
          ? ru
            ? "Проверяем доступ…"
            : "Checking access…"
          : connected
            ? ru
              ? "Для доступа нужна подтверждённая роль на сервере автора."
              : "A verified role on the creator’s server is required."
            : downloads
              ? ru
                ? "Войдите через Discord, чтобы увидеть загрузки."
                : "Connect Discord to see your downloads."
              : ru
                ? "Войдите через Discord, чтобы увидеть доступные сборки."
                : "Connect Discord to see your available builds."}
      </p>
      <button className="build-action" onClick={() => setPage("account")}>
        <Icon name="Discord" size={18} />
        {ru ? "Перейти в аккаунт" : "Go to account"}
      </button>
    </div>
  );
}
