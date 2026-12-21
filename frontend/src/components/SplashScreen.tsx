import { Icon } from "./Icon";
import { useReducedMotion } from "framer-motion";
import { useUIStore } from "../store/uiStore";
import TitleBar from "./TauriTitleBar";
import BrandLogo, { BrandSymbol } from "./BrandLogo";

export default function SplashScreen({ onEnter }: { onEnter: () => void }) {
  const { language, animations } = useUIStore();
  const reducedMotion = useReducedMotion();
  const ru = language === "Русский";
  return (
    <div
      className="splash-screen"
      data-motion={animations && !reducedMotion ? "on" : "off"}
    >
      <TitleBar />
      <header className="splash-brand drag-region">
        <BrandLogo placement="welcome" />
      </header>
      <main className="splash-content">
        <div className="splash-copy">
          <h1 className={ru ? "splash-heading-ru" : undefined}>
            {ru ? (
              <>
                Ваша игра.
                <br />
                <span>Ваш интерфейс.</span>
              </>
            ) : (
              <>
                Your game.
                <br />
                <span>Your interface.</span>
              </>
            )}
          </h1>
          <p>
            {ru
              ? "UI-паки и классовые ауры для вашей версии WoW. Выберите оформление, установите нужное и следите за обновлениями в одном приложении."
              : "UI packs and class auras for your version of WoW. Choose your style, install what you need and keep up with updates in one app."}
          </p>
          <button className="hub-button splash-enter" onClick={onEnter}>
            {ru ? "Открыть UI Labs" : "Open UI Labs"}
            <Icon name="ArrowRight" />
          </button>
          <div className="splash-capabilities">
            <span>
              <Icon name="Layers3" />
              UI Packs
            </span>
            <span>
              <Icon name="Sparkles" />
              WeakAuras / CDM
            </span>
            <span>
              <Icon name="RefreshCw" />
              {ru ? "Обновления" : "Updates"}
            </span>
          </div>
        </div>
        <div className="splash-visual" aria-hidden="true">
          <div className="splash-logo-core">
            <BrandSymbol className="splash-symbol" />
          </div>
          <div className="floating-tag floating-tag-ui">
            <span>
              <Icon name="Layers3" />
            </span>
            <div>
              <strong>{ru ? "Ваше оформление" : "Your style"}</strong>
              <small>DPS Color / Dark</small>
            </div>
          </div>
          <div className="floating-tag floating-tag-aura">
            <span>
              <Icon name="Sparkles" />
            </span>
            <div>
              <strong>{ru ? "Классовые ауры" : "Class auras"}</strong>
              <small>{ru ? "Для вашего класса" : "Built for your class"}</small>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
