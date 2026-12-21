import { useState } from "react";
import { navigation } from "../data/mockData";
import { pageShortcuts, shortcutLabel } from "../lib/shortcuts";
import { useShellStore } from "../store/shellStore";
import { useUIStore } from "../store/uiStore";
import { Button, Select, Modal } from "./ui";

export default function AppearancePanel() {
  const { theme, setTheme } = useShellStore();
  const ru = useUIStore((s) => s.language === "Русский");
  const [help, setHelp] = useState(false);
  const helpTitle = ru ? "Управление приложением" : "App controls";
  const themeLabel = ru ? "Тема приложения" : "App theme";

  return (
    <section className="utility-section">
      <div className="utility-choice">
        <div>
          <h2>{ru ? "Оформление" : "Appearance"}</h2>
          <p className="mt-1 text-sm text-muted">{themeLabel}</p>
        </div>
        <Select
          label={themeLabel}
          value={theme}
          onValueChange={(value) =>
            setTheme(value as "light" | "dark" | "system")
          }
          options={[
            { value: "light", label: ru ? "Светлая" : "Light" },
            { value: "dark", label: ru ? "Тёмная" : "Dark" },
            { value: "system", label: ru ? "Как в системе" : "System" },
          ]}
        />
      </div>
      <div className="foundation-row">
        <Button onClick={() => setHelp(true)}>{helpTitle}</Button>
      </div>
      <Modal
        open={help}
        onOpenChange={setHelp}
        title={helpTitle}
        description={ru ? "Клавиатура и мышь" : "Keyboard and mouse"}
      >
        <dl className="controls-list">
          {navigation.map((item) => {
            const key = pageShortcuts[item.id];
            return (
              key && (
                <div key={item.id}>
                  <dt>{ru ? item.ru : item.label}</dt>
                  <dd>
                    <kbd>{shortcutLabel(key)}</kbd>
                  </dd>
                </div>
              )
            );
          })}
          <div>
            <dt>{ru ? "Поиск в каталоге" : "Search catalog"}</dt>
            <dd>
              <kbd>{shortcutLabel("K")}</kbd>
            </dd>
          </div>
          <div>
            <dt>{ru ? "Свернуть или развернуть панель" : "Toggle sidebar"}</dt>
            <dd>
              <kbd>{shortcutLabel("B")}</kbd>
            </dd>
          </div>
          <div>
            <dt>{ru ? "Сменить тему" : "Change theme"}</dt>
            <dd>
              <kbd>{shortcutLabel("Shift+L")}</kbd>
            </dd>
          </div>
          <div>
            <dt>{ru ? "Закрыть диалог или меню" : "Close dialog or menu"}</dt>
            <dd>
              <kbd>Esc</kbd>
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-muted">
          {ru
            ? "Щёлкните правой кнопкой мыши по боковой панели, чтобы открыть её меню."
            : "Right-click the sidebar to open its menu."}
        </p>
        <div className="foundation-row">
          <Button variant="primary" onClick={() => setHelp(false)}>
            {ru ? "Понятно" : "Got it"}
          </Button>
        </div>
      </Modal>
    </section>
  );
}
