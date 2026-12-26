// Keep the navigation icons consistent with the previous sidebar.
/* eslint-disable-next-line no-restricted-imports */
import {
  LayoutGrid,
  Sparkles,
  Layers3,
  Download,
  Newspaper,
  Settings2,
  UserRound,
} from "lucide-react";
import * as Tip from "@radix-ui/react-tooltip";
import { useUIStore } from "../store/uiStore";
import { games, navigation } from "../data/mockData";
import { sampleBuilds } from "../data/storefront";
import { devPageAccess } from "../lib/devAccess";
import { useShellStore } from "../store/shellStore";
import { useCatalogStore } from "../store/catalogStore";
import { taskActive, usePackageStore } from "../store/packageStore";
import {
  CatalogHeader,
  CatalogSearch,
  FavoriteCreators,
  AvailableUpdates,
} from "./SidebarCatalog";
import { Icon } from "./Icon";
import { ContextMenu } from "./ui";
import "./sidebar-navigation.css";

const icons = {
  home: LayoutGrid,
  weakauras: Sparkles,
  myBuilds: Layers3,
  downloads: Download,
  news: Newspaper,
};
const mainLinks = navigation.filter(
  (item) => item.id !== "account" && item.id !== "settings",
);
const sampleCount = sampleBuilds.filter((b) => b.status !== "locked").length;

function ActiveTask({ ru, compact }: { ru: boolean; compact: boolean }) {
  const task = usePackageStore((s) => s.state?.task);
  const pack = usePackageStore((s) =>
    s.packages.find((p) => p.id === task?.packageId),
  );
  const setPage = useUIStore((s) => s.setActivePage);
  if (!task || !taskActive(task.phase)) return null;
  const game = games.find((g) => g.id === pack?.gameId);
  const title = ru ? "Последнее обновление" : "Latest update";
  const progress =
    task.total > 0
      ? Math.min(100, Math.round((100 * task.received) / task.total))
      : undefined;
  const phases: Record<string, string> = {
    authorizing: ru ? "Проверка доступа" : "Checking access",
    downloading: ru ? "Загрузка" : "Downloading",
    verifying: ru ? "Проверка файлов" : "Verifying files",
    installing: ru ? "Установка" : "Installing",
  };
  const phase = phases[task.phase] ?? (ru ? "В работе" : "In progress");
  const name = pack?.name || task.name;
  return (
    <button
      className="rail-task"
      onClick={() => setPage("downloads")}
      title={name + " · " + phase}
      aria-label={[title, name, phase].join(" · ")}
    >
      {!compact && <span className="rail-caption">{title}</span>}
      <span className="rail-task-info">
        {game ? (
          <img className="rail-cover" src={game.art} alt="" />
        ) : (
          <Icon name="Download" size={20} />
        )}
        {!compact && (
          <>
            <span className="rail-description">
              <strong>{name}</strong>
              <small>
                {new Date().toLocaleDateString(ru ? "ru-RU" : "en-US", {
                  day: "numeric",
                  month: "short",
                })}
              </small>
            </span>
            <Icon name="ArrowUpRight" size={16} />
          </>
        )}
      </span>
      {!compact && (
        <span className="rail-phase">
          {phase}
          {task.phase === "downloading" &&
            progress !== undefined &&
            " · " + progress + "%"}
        </span>
      )}
      {task.phase === "downloading" && <progress max={100} value={progress} />}
    </button>
  );
}

export default function Sidebar() {
  const { activePage, setActivePage, language, profile } = useUIStore();
  const source = useCatalogStore((s) => s.source);
  const compact = useShellStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useShellStore((s) => s.toggleSidebar);
  const published = usePackageStore((s) =>
    s.ready && s.configured && !s.loading && !s.error ? s.packages.length : 0,
  );
  const active = usePackageStore((s) => taskActive(s.state?.task?.phase));
  const access = profile.verified && profile.subscribed;
  const counts: Partial<Record<keyof typeof icons, number>> = {
    myBuilds: access
      ? published
      : devPageAccess && !profile.connected
        ? sampleCount
        : 0,
    downloads: access && active ? 1 : 0,
  };
  const ru = language === "Русский";
  const section =
    activePage === "build"
      ? source
      : activePage === "weakauras" || activePage === "auras"
        ? "weakauras"
        : ["games", "details", "profiles", "uipacks"].includes(activePage)
          ? "home"
          : activePage;
  const account = ru ? "Аккаунт" : "Account";
  const settings = ru ? "Настройки" : "Settings";
  const login = profile.loginPending
    ? ru
      ? "Ожидаем вход"
      : "Signing in"
    : ru
      ? "Войти через Discord"
      : "Sign in with Discord";
  const user = profile.username || account;
  const subtitle = access
    ? ru
      ? "Подписчик"
      : "Subscriber"
    : profile.verified
      ? ru
        ? "Нет роли"
        : "No role"
      : ru
        ? "Подключён"
        : "Connected";
  return (
    <ContextMenu
      items={[
        {
          label: compact
            ? ru
              ? "Развернуть панель"
              : "Expand sidebar"
            : ru
              ? "Свернуть панель"
              : "Collapse sidebar",
          onSelect: toggleSidebar,
        },
      ]}
    >
      <aside
        className="labs-sidebar"
        id="app-navigation"
        data-compact={compact}
      >
        <CatalogHeader ru={ru} compact={compact} />
        <CatalogSearch ru={ru} compact={compact} />
        <div className="rail-scroll">
          <nav aria-label={ru ? "Основная навигация" : "Main navigation"}>
            {mainLinks.map((item) => {
              const label = ru ? item.ru : item.label;
              const PageIcon = icons[item.id];
              const count = counts[item.id];
              return (
                <Tip.Root key={item.id}>
                  <Tip.Trigger asChild>
                    <button
                      className="rail-row"
                      aria-label={label}
                      aria-current={section === item.id ? "page" : undefined}
                      data-page={item.id}
                      onClick={() => setActivePage(item.id)}
                    >
                      <PageIcon size={18} strokeWidth={1.75} aria-hidden />
                      {!compact && <span className="rail-name">{label}</span>}
                      {!!count && <span className="rail-count">{count}</span>}
                    </button>
                  </Tip.Trigger>
                  {compact && (
                    <Tip.Portal>
                      <Tip.Content
                        side="right"
                        sideOffset={8}
                        className="ui-tooltip"
                      >
                        {label}
                        {!!count && " · " + count}
                      </Tip.Content>
                    </Tip.Portal>
                  )}
                </Tip.Root>
              );
            })}
          </nav>
          <FavoriteCreators ru={ru} compact={compact} />
          <AvailableUpdates ru={ru} compact={compact} />
          {access && active && <ActiveTask ru={ru} compact={compact} />}
        </div>
        <footer className="rail-footer">
          <button
            data-page="account"
            className={profile.connected ? "rail-profile" : "rail-login"}
            aria-label={profile.connected ? account + " · " + user : login}
            title={profile.connected ? user + " · " + account : login}
            aria-current={section === "account" ? "page" : undefined}
            onClick={() => setActivePage("account")}
          >
            {profile.connected ? (
              <>
                {profile.avatarUrl ? (
                  <img className="rail-avatar" src={profile.avatarUrl} alt="" />
                ) : (
                  <UserRound size={20} />
                )}
                {!compact && (
                  <span className="rail-description">
                    <strong>{user}</strong>
                    <small>{subtitle}</small>
                  </span>
                )}
              </>
            ) : (
              <>
                <Icon name="Discord" size={20} />
                {!compact && login}
              </>
            )}
          </button>
          <button
            className="rail-settings"
            aria-label={settings}
            data-page="settings"
            title={settings}
            aria-current={section === "settings" ? "page" : undefined}
            onClick={() => setActivePage("settings")}
          >
            <Settings2 size={19} strokeWidth={1.75} />
          </button>
        </footer>
      </aside>
    </ContextMenu>
  );
}
