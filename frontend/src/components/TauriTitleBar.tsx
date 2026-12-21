import { Icon } from "./Icon";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { nativeAvailable } from "../platform/desktop";
import { useShellStore } from "../store/shellStore";
import { useUIStore } from "../store/uiStore";
import { Tooltip } from "./ui";
import { toast } from "sonner";
import { shortcutLabel } from "../lib/shortcuts";
export default function TauriTitleBar() {
  const ru = useUIStore((s) => s.language) === "Русский";
  const { sidebarCollapsed, toggleSidebar, resolvedTheme, setTheme } =
    useShellStore();
  const action = (fn: () => Promise<void>) => {
    if (nativeAvailable())
      void fn().catch(() => toast.error("Не удалось изменить состояние окна"));
  };
  return (
    <header className="titlebar flex h-14 shrink-0 items-center gap-2 px-4">
      <Tooltip label={`Свернуть панель · ${shortcutLabel("B")}`}>
        <button
          className="shell-icon"
          aria-label={
            ru
              ? sidebarCollapsed
                ? "Развернуть боковую панель"
                : "Свернуть боковую панель"
              : sidebarCollapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
          }
          aria-controls="app-navigation"
          onClick={toggleSidebar}
        >
          <Icon name="PanelLeft" />
        </button>
      </Tooltip>
      <div
        data-tauri-drag-region
        className="drag-region self-stretch flex-1"
        onMouseDown={(event) => {
          if (event.button === 0 && nativeAvailable())
            void getCurrentWindow().startDragging();
        }}
        onDoubleClick={() => action(() => getCurrentWindow().toggleMaximize())}
      />
      <Tooltip label={`Сменить тему · ${shortcutLabel("Shift+L")}`}>
        <button
          className="shell-icon"
          aria-label={ru ? "Сменить тему" : "Change theme"}
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          {resolvedTheme === "dark" ? (
            <Icon name="Sun" />
          ) : (
            <Icon name="Moon" />
          )}
        </button>
      </Tooltip>
      <div className="window-controls">
        <button
          aria-label={ru ? "Свернуть окно" : "Minimize window"}
          onClick={() => action(() => getCurrentWindow().minimize())}
        >
          <Icon name="Minus" />
        </button>
        <button
          aria-label={ru ? "Развернуть окно" : "Maximize window"}
          onClick={() => action(() => getCurrentWindow().toggleMaximize())}
        >
          <Icon name="Maximize2" />
        </button>
        <button
          className="window-close"
          aria-label={ru ? "Закрыть приложение" : "Close app"}
          onClick={() => action(() => getCurrentWindow().close())}
        >
          <Icon name="X" />
        </button>
      </div>
    </header>
  );
}
