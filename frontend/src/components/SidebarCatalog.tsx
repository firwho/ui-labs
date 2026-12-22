import { useRef, useEffect, useCallback } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { ContextMenu } from "./ui";
import { CreatorAvatar } from "./CreatorArt";
import { creators as fallbackCreators, sampleBuilds } from "../data/storefront";
import { shortcutLabel } from "../lib/shortcuts";
import { useFavoriteCreators } from "../store/useFavoriteCreators";
import { goToCreator } from "../lib/creatorNavigation";
import { useCatalogStore } from "../store/catalogStore";
import { useShellStore } from "../store/shellStore";
import { useUIStore } from "../store/uiStore";
import { Icon } from "./Icon";
import { BrandSymbol } from "./BrandLogo";

type Options = { ru: boolean; compact: boolean };
export function CatalogHeader({ ru, compact }: Options) {
  const setPage = useUIStore((s) => s.setActivePage);
  const toggle = useShellStore((s) => s.toggleSidebar);
  const label = compact
    ? ru
      ? "Развернуть панель"
      : "Expand sidebar"
    : ru
      ? "Свернуть панель"
      : "Collapse sidebar";
  return (
    <div className="rail-header">
      <button
        className="rail-logo"
        aria-label="UI Labs"
        onClick={() => setPage("home")}
      >
        <BrandSymbol className="sidebar-symbol" />
      </button>
      <button
        className="rail-toggle"
        aria-label={label}
        aria-expanded={!compact}
        title={label + " · " + shortcutLabel("B")}
        onClick={toggle}
      >
        <Icon name="PanelLeft" size={19} />
      </button>
    </div>
  );
}

export function CatalogSearch({ ru, compact }: Options) {
  const query = useCatalogStore((s) => s.query);
  const setPage = useUIStore((s) => s.setActivePage);
  const toggle = useShellStore((s) => s.toggleSidebar);
  const input = useRef<HTMLInputElement>(null);
  const label = ru
    ? "Поиск по сборкам и креаторам"
    : "Search builds and creators";
  const shortcut = shortcutLabel("K");
  const focus = useCallback(() => {
    if (compact) toggle();
    setPage("home");
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.select();
    });
  }, [compact, toggle, setPage]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        e.shiftKey ||
        e.isComposing ||
        (e.code !== "KeyK" && e.key.toLowerCase() !== "k") ||
        document.querySelector(
          '[role="dialog"], [role="menu"], [role="listbox"]',
        )
      )
        return;
      e.preventDefault();
      if (!e.repeat) focus();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [focus]);
  if (compact)
    return (
      <button
        className="rail-row rail-search-icon"
        title={label + " · " + shortcut}
        aria-label={label}
        onClick={focus}
      >
        <Icon name="Search" size={19} />
      </button>
    );
  return (
    <form
      className="rail-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        setPage("home");
      }}
    >
      <Icon name="Search" size={18} />
      <input
        type="search"
        ref={input}
        aria-label={label}
        aria-keyshortcuts="Control+k Meta+k"
        placeholder={ru ? "Поиск в каталоге" : "Search catalog"}
        value={query}
        onChange={(e) => {
          useCatalogStore.setState({ query: e.target.value, scrollTop: 0 });
          setPage("home");
        }}
      />
      {!query && <kbd>{shortcut}</kbd>}
    </form>
  );
}

export function FavoriteCreators({ ru, compact }: Options) {
  const liveCreators = useCatalogStore((s) => s.liveCreators);
  const authors = liveCreators ?? fallbackCreators;
  const { creators, favorites, change } = useFavoriteCreators();
  const remove = ru ? "Убрать из избранного" : "Remove from favorites";
  const title = ru ? "Избранные креаторы" : "Favorite creators";
  const manage = ru
    ? "Выбрать избранных креаторов"
    : "Manage favorite creators";
  return (
    <section className="rail-group" aria-label={title}>
      <div className="rail-heading">
        {!compact && <h2>{title}</h2>}
        <Menu.Root>
          <Menu.Trigger
            className="rail-plus"
            aria-label={manage}
            title={manage}
          >
            +
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content
              className="ui-menu rail-menu"
              sideOffset={5}
              collisionPadding={8}
            >
              <Menu.Label>{title}</Menu.Label>
              {creators.map((name) => (
                <Menu.CheckboxItem
                  className="ui-menu-item"
                  key={name}
                  checked={favorites.includes(name)}
                  onSelect={(e) => e.preventDefault()}
                  onCheckedChange={(v) => change(name, v === true)}
                >
                  <span>{name}</span>
                  <Menu.ItemIndicator>
                    <Icon name="Check" />
                  </Menu.ItemIndicator>
                </Menu.CheckboxItem>
              ))}
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
      {favorites.map((name) => {
        const author = authors.find((a) => a.name === name);
        if (!author) return null;
        const count = author.builds.length;
        return (
          <ContextMenu
            key={name}
            items={[{ label: remove, onSelect: () => change(name, false) }]}
          >
            <div
              className="rail-favorite"
              onContextMenu={(e) => e.stopPropagation()}
            >
              <button
                className="rail-row rail-creator"
                title={name}
                aria-label={name + " · " + count}
                onClick={() => {
                  goToCreator(author.id);
                }}
              >
                <CreatorAvatar
                  className="rail-avatar"
                  author={author}
                  ru={ru}
                />
                {!compact && (
                  <>
                    <span className="rail-name">{name}</span>
                    <span className="rail-count">{count}</span>
                  </>
                )}
              </button>
              <button
                className="rail-remove"
                title={remove}
                aria-label={remove + " · " + name}
                onClick={() => change(name, false)}
              >
                <Icon name="X" size={14} />
              </button>
            </div>
          </ContextMenu>
        );
      })}
      {!favorites.length && !compact && (
        <p className="rail-hint">
          {ru
            ? "Добавьте креаторов кнопкой плюс"
            : "Add creators with the plus button"}
        </p>
      )}
    </section>
  );
}

export function AvailableUpdates({ ru, compact }: Options) {
  const liveBuilds = useCatalogStore((s) => s.liveBuilds);
  const updates = (liveBuilds ?? sampleBuilds).filter(
    (b) => b.status === "update",
  );
  const setPage = useUIStore((s) => s.setActivePage);
  const title = ru ? "Есть обновления" : "Updates available";
  const badge = ru ? "Новая версия" : "New version";
  if (!updates.length) return null;
  return (
    <section className="rail-group" aria-label={title}>
      {!compact && (
        <div className="rail-heading">
          <h2>{title}</h2>
          <span className="rail-badge">{updates.length}</span>
        </div>
      )}
      {updates.slice(0, 3).map((build) => (
        <button
          className="rail-row rail-update"
          key={build.id}
          aria-label={build.name + " · " + badge + " " + build.version}
          title={build.name + " · " + badge}
          onClick={() => {
            useCatalogStore.setState({
              selected: build,
              source: "home",
              scrollTop: 0,
            });
            setPage("build");
          }}
        >
          <img
            className="rail-cover"
            src={build.cover.src ?? undefined}
            alt=""
          />
          {!compact && (
            <>
              <span className="rail-description">
                <strong>{build.name}</strong>
                <small>
                  v{build.version} · {build.creator}
                </small>
              </span>
              <span className="rail-new">{badge}</span>
            </>
          )}
        </button>
      ))}
    </section>
  );
}
