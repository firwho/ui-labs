import { useUIStore } from "../store/uiStore";
import { usePackageStore, taskActive } from "../store/packageStore";
import { nativeAvailable } from "../platform/desktop";
import { shortcutLabel } from "../lib/shortcuts";
export default function StatusBar() {
  const ru = useUIStore((s) => s.language) === "Русский";
  const profile = useUIStore((s) => s.profile);
  const task = usePackageStore((s) => s.state?.task);
  return (
    <footer className="shell-statusbar" role="status">
      <span>
        <i
          className={
            profile.verified && profile.subscribed ? "status-online" : ""
          }
        />
        {profile.verified && profile.subscribed
          ? ru
            ? "Доступ подтверждён"
            : "Access confirmed"
          : ru
            ? "Проверка доступа в аккаунте"
            : "Check access in your account"}
      </span>
      <span>
        {taskActive(task?.phase)
          ? ru
            ? "Выполняется установка"
            : "Installation in progress"
          : nativeAvailable()
            ? ru
              ? "Готово"
              : "Ready"
            : ru
              ? "Предпросмотр интерфейса"
              : "Interface preview"}
        <kbd>{shortcutLabel("K")}</kbd>
      </span>
    </footer>
  );
}
