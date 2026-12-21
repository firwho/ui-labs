import { Icon } from "../components/Icon";
import { useUIStore } from "../store/uiStore";
import "./home.css";

export default function NewsPage() {
  const ru = useUIStore((state) => state.language === "Русский");
  const setActivePage = useUIStore((state) => state.setActivePage);

  return (
    <section className="storefront access-notice" aria-labelledby="news-empty">
      <Icon name="Newspaper" size={36} />
      <h2 id="news-empty">{ru ? "Новостей пока нет" : "No news yet"}</h2>
      <p>
        {ru
          ? "Здесь появятся объявления об обновлениях UI Labs и новых сборках."
          : "Updates to UI Labs and new builds will be announced here."}
      </p>
      <button className="build-action" onClick={() => setActivePage("home")}>
        {ru ? "Открыть каталог" : "Browse catalog"}
        <Icon name="ArrowRight" />
      </button>
    </section>
  );
}
