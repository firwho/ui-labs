import { goToCreator } from "../lib/creatorNavigation";
import { CreatorAvatar, CreatorCover } from "./CreatorArt";
import { useLayoutEffect, useRef } from "react";
import { Icon } from "./Icon";
import { buildStates, type CatalogBuild } from "../data/storefront";
import { useCatalogStore } from "../store/catalogStore";
import { useUIStore } from "../store/uiStore";

export default function BuildGrid({
  results,
  source,
}: {
  results: CatalogBuild[];
  source: "home" | "weakauras" | "myBuilds" | "creator";
}) {
  const ru = useUIStore((s) => s.language === "Русский");
  const setActivePage = useUIStore((s) => s.setActivePage);
  const states = buildStates(ru);
  const catalog = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const main = catalog.current?.closest("main");
    const { scrollTop } = useCatalogStore.getState();
    if (main && scrollTop && useCatalogStore.getState().source === source) {
      main.scrollTop = scrollTop;
      useCatalogStore.setState({ scrollTop: 0 });
    }
  }, [source]);
  const openBuild = (selected: CatalogBuild) => {
    useCatalogStore.setState({
      source,
      selected,
      scrollTop: catalog.current?.closest("main")?.scrollTop ?? 0,
    });
    setActivePage("build");
  };
  return (
    <ul ref={catalog} className="storefront-grid">
      {results.map((build) => {
        const state = states[build.status];
        return (
          <li key={build.id} className="build-tile" data-status={build.status}>
            <button
              className="build-preview"
              onClick={() => openBuild(build)}
              aria-label={(ru ? "Открыть сборку " : "Open build ") + build.name}
            >
              <CreatorCover build={build} ru={ru} />
              <span className="build-name">{build.name}</span>
            </button>
            <div className="build-meta">
              <button
                className="build-author"
                disabled={source === "creator"}
                onClick={() => goToCreator(build.author.id)}
              >
                <CreatorAvatar
                  className="rail-avatar"
                  author={build.author}
                  ru={ru}
                />
                {build.creator}
              </button>
              <span>
                {build.supported.map((game) => game.title).join(" / ") ||
                  (ru ? "Версия не указана" : "Edition unknown")}
              </span>
            </div>
            <div className="build-footer">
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
              <button className="build-action" onClick={() => openBuild(build)}>
                {state.action}
                <Icon name={state.icon} />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
