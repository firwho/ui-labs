import { CreatorAvatar } from "../components/CreatorArt";
import { creators as fallbackCreators } from "../data/storefront";
import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { sampleMemberships } from "../data/creatorMemberships";
import type { V1Membership } from "../lib/v1Api";
import { CreatorMemberships, nativeAvailable } from "../platform/desktop";
import { selectCreator, useCatalogStore } from "../store/catalogStore";
import { useUIStore } from "../store/uiStore";
import "./home.css";
import "./account.css";

function DiscordAccount({ ru }: { ru: boolean }) {
  const {
    profile,
    authReady,
    authBusy,
    authError,
    login,
    logout,
    refreshAuth,
  } = useUIStore();
  const [checking, setChecking] = useState(false);
  const desktop = nativeAvailable();
  const busy = authBusy || checking;
  const { connected, loginPending, verified, subscribed, checkedAt } = profile;
  const t = (r: string, e: string) => (ru ? r : e);

  const refresh = async () => {
    setChecking(true);
    try {
      await refreshAuth(true);
    } finally {
      setChecking(false);
    }
  };

  function accountStatus() {
    if (!desktop)
      return t(
        "Вход через Discord доступен в настольном приложении UI Labs.",
        "Sign in with Discord in the UI Labs desktop app.",
      );
    if (!authReady) return t("Проверяем сессию…", "Checking session…");
    if (loginPending)
      return t(
        "Завершите вход в браузере.",
        "Finish signing in through your browser.",
      );
    if (checking) return t("Проверяем доступ…", "Checking access…");
    if (!connected)
      return t(
        "Войдите, чтобы проверить доступ к сборкам.",
        "Sign in to check access to builds.",
      );
    if (!verified)
      return t(
        "Discord подключён. Доступ пока не подтверждён.",
        "Discord connected. Access has not yet been verified.",
      );
    return subscribed
      ? t(
          "Discord подключён. Доступ подтверждён.",
          "Discord connected. Access verified.",
        )
      : t(
          "Discord подключён. Роль с доступом не найдена.",
          "Discord connected. No eligible role found.",
        );
  }

  // Routine responses describe the single legacy server. Show the session state
  // above instead, while retaining failures, retry times and diagnostics.
  const routineMessage = [
    "Подписка подтверждена",
    "На сервере нет роли с доступом к UI",
    "Завершите вход в браузере",
  ].includes(profile.message);
  const message =
    authError ||
    (profile.message.startsWith("Вступите в Discord-сервер ")
      ? t(
          "Вступите на Discord-сервер автора и повторите проверку.",
          "Join the creator’s Discord server and check again.",
        )
      : routineMessage
        ? ""
        : profile.message);

  return (
    <section className="discord-account" aria-labelledby="discord-name">
      <div className="discord-summary">
        <div className="discord-identity">
          <div className="discord-avatar">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt="" />
            ) : (
              <Icon name="Discord" size={32} />
            )}
          </div>
          <div>
            <h2 id="discord-name">{profile.username || "Discord"}</h2>
            <p role="status">{accountStatus()}</p>
          </div>
        </div>
        <div className="discord-actions">
          {loginPending ? (
            <button disabled={busy} onClick={() => void logout()}>
              {t("Отменить вход", "Cancel sign-in")}
            </button>
          ) : (
            <>
              {desktop && (connected || message) && (
                <button
                  disabled={busy || !authReady}
                  onClick={() => void refresh()}
                >
                  <Icon name="RefreshCw" size={17} />
                  {t("Проверить доступ", "Check access")}
                </button>
              )}
              <button
                className={connected ? "" : "discord-login"}
                disabled={!desktop || busy || !authReady}
                onClick={() => void login()}
              >
                {!connected && <Icon name="Discord" size={18} />}
                {connected
                  ? t("Войти заново", "Reconnect")
                  : t("Войти через Discord", "Sign in with Discord")}
              </button>
              {desktop && (connected || message) && (
                <button disabled={busy} onClick={() => void logout()}>
                  {t("Выйти", "Sign out")}
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {desktop && message && (
        <p className="discord-notice" role="status">
          {message}
        </p>
      )}
      {desktop && checkedAt > 0 && (
        <p className="discord-check">
          {t("Последняя проверка", "Last checked")} ·{" "}
          <time dateTime={new Date(checkedAt).toISOString()}>
            {new Date(checkedAt).toLocaleString(ru ? "ru-RU" : "en-US", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </time>
        </p>
      )}
    </section>
  );
}

function CreatorServers({ ru }: { ru: boolean }) {
  const setPage = useUIStore((s) => s.setActivePage);
  const connected = useUIStore((s) => s.profile.connected);
  const checkedAt = useUIStore((s) => s.profile.checkedAt);
  const liveCreators = useCatalogStore((s) => s.liveCreators);
  const creators = liveCreators ?? fallbackCreators;
  const [liveMemberships, setLiveMemberships] = useState<
    V1Membership[] | null
  >(null);
  const [needsGuildsScope, setNeedsGuildsScope] = useState(false);

  useEffect(() => {
    if (!nativeAvailable() || !connected) {
      setLiveMemberships(null);
      setNeedsGuildsScope(false);
      return;
    }
    let cancelled = false;
    void CreatorMemberships(false)
      .then((res) => {
        if (cancelled) return;
        setNeedsGuildsScope(res.needsGuildsScope === true);
        setLiveMemberships(
          Array.isArray(res.memberships) && res.memberships.length > 0
            ? res.memberships
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setLiveMemberships(null);
          setNeedsGuildsScope(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [connected, checkedAt]);

  const showBuilds = (creator: string) => {
    selectCreator(creator);
    setPage("home");
  };
  const usingLive = liveMemberships !== null;
  return (
    <section className="creator-servers" aria-labelledby="creator-heading">
      <div className="creator-heading">
        <h2 id="creator-heading">
          {ru ? "Серверы авторов" : "Creator servers"}
        </h2>
        {!usingLive && <span>{ru ? "Демо-данные" : "Sample data"}</span>}
      </div>
      {needsGuildsScope && (
        <p className="discord-notice" role="status">
          {ru
            ? "Войдите через Discord заново, чтобы разрешить чтение списка серверов."
            : "Reconnect Discord to allow reading your server list."}
        </p>
      )}
      {!usingLive && (
        <p>
          {ru
            ? "Серверы и роли показаны для примера. Они не влияют на доступ к загрузкам."
            : "These sample servers and roles do not affect download access."}
        </p>
      )}
      {usingLive ? (
        <ul className="creator-list">
          {liveMemberships.map((entry) => {
            const author = creators.find((c) => c.id === entry.creatorId);
            return (
              <li key={entry.guildId} className="creator-row">
                <div className="creator-identity">
                  {author && (
                    <CreatorAvatar
                      className="creator-emblem"
                      author={author}
                      ru={ru}
                    />
                  )}
                  <div>
                    <h3>{entry.serverName}</h3>
                    <p>
                      {ru ? "Автор" : "Creator"} · {entry.creatorName}
                    </p>
                  </div>
                </div>
                <div className="creator-access">
                  {entry.matchedRoles.length ? (
                    <ul
                      className="creator-roles"
                      aria-label={
                        ru
                          ? "Роли на сервере " + entry.serverName
                          : "Roles on " + entry.serverName
                      }
                    >
                      {entry.matchedRoles.map((role) => (
                        <li key={role.id}>{role.name}</li>
                      ))}
                    </ul>
                  ) : (
                    <span className="creator-missing">
                      <Icon name="Info" size={17} />
                      {ru ? "Роль не назначена" : "No role assigned"}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => showBuilds(entry.creatorName)}
                  aria-label={
                    (ru ? "Сборки автора " : "Builds by ") + entry.creatorName
                  }
                >
                  {ru ? "Сборки" : "Builds"}
                  <Icon name="ArrowRight" size={17} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="creator-list">
        {sampleMemberships.map(
          ({ creator, server, roles, requiredTier, restrictedBuild }) => {
            const author = creators.find((c) => c.name === creator);
            return (
            <li key={creator} className="creator-row">
              <div className="creator-identity">
                {author && (
                  <CreatorAvatar
                    className="creator-emblem"
                    author={author}
                    ru={ru}
                  />
                )}
                <div>
                  <h3>{server}</h3>
                  <p>
                    {ru ? "Автор" : "Creator"} · {creator}
                  </p>
                </div>
              </div>
              <div className="creator-access">
                {roles.length ? (
                  <ul
                    className="creator-roles"
                    aria-label={
                      ru ? "Роли на сервере " + server : "Roles on " + server
                    }
                  >
                    {roles.map((role) => (
                      <li key={role}>{role}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="creator-missing">
                    <Icon name="Info" size={17} />
                    {ru ? "Роль не назначена" : "No role assigned"}
                  </span>
                )}
                <p>
                  {ru ? (
                    <>
                      Для <strong>{restrictedBuild}</strong> нужен уровень{" "}
                      <strong>{requiredTier}</strong>.
                    </>
                  ) : (
                    <>
                      <strong>{restrictedBuild}</strong> requires the{" "}
                      <strong>{requiredTier}</strong> tier.
                    </>
                  )}
                </p>
              </div>
              <button
                onClick={() => showBuilds(creator)}
                aria-label={(ru ? "Сборки автора " : "Builds by ") + creator}
              >
                {ru ? "Сборки" : "Builds"}
                <Icon name="ArrowRight" size={17} />
              </button>
            </li>
            );
          },
        )}
      </ul>
      )}
    </section>
  );
}

export default function AccountPage() {
  const ru = useUIStore((s) => s.language === "Русский");
  return (
    <div className="storefront account-page">
      <DiscordAccount ru={ru} />
      <CreatorServers ru={ru} />
      <details className="account-help">
        <summary>
          <Icon name="ShieldCheck" size={19} />
          {ru
            ? "Как работает проверка доступа?"
            : "How does access verification work?"}
          <Icon name="ChevronDown" />
        </summary>
        <p>
          {ru
            ? "Вход через Discord подтверждает личность. Для загрузки сборки нужна подходящая роль на сервере автора и соединение с интернетом. Если роль изменилась, нажмите «Проверить доступ» в приложении."
            : "Discord verifies your identity. Downloading a build requires the right role on the creator’s server and an internet connection. If your role changes, use Check access in the app."}
        </p>
        <p>
          {ru
            ? "При временном сбое ранее подтверждённый доступ к страницам сохраняется до перезапуска. Выход из аккаунта, недействительная сессия или подтверждённое снятие роли закрывают доступ."
            : "During a temporary outage, previously verified page access lasts until restart. Signing out, an invalid session or confirmed role removal ends access."}
        </p>
      </details>
    </div>
  );
}
