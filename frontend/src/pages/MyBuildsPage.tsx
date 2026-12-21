import AccessNotice from "../components/AccessNotice";
import BuildGrid from "../components/BuildGrid";
import PackageInstaller, {
  CatalogNotice,
  InstallActivity,
  usePackageCatalog,
} from "../components/PackageInstaller";
import { games } from "../data/mockData";
import { sampleBuilds } from "../data/storefront";
import { devPageAccess } from "../lib/devAccess";
import { usePackageStore } from "../store/packageStore";
import { useUIStore } from "../store/uiStore";
import "./home.css";

// The existing server returns only published packages allowed by the user's roles.
// PackageInstaller lists all versions for a given game and style or class.
function PublishedBuilds() {
  usePackageCatalog();
  const packages = usePackageStore((s) => s.packages);
  const ready = usePackageStore(
    (s) => s.ready && !s.loading && !s.error && s.configured,
  );
  const groups = new Map<string, (typeof packages)[number]>();
  for (const pack of packages) {
    const option = pack.kind === "ui" ? pack.variant : pack.className;
    groups.set([pack.gameId, pack.kind, option].join("/"), pack);
  }
  return (
    <div className="storefront published-builds">
      <CatalogNotice />
      <InstallActivity />
      {ready && (
        <ul className="storefront-grid">
          {Array.from(groups, ([key, pack]) => {
            const game = games.find((item) => item.id === pack.gameId);
            const ui = pack.kind === "ui";
            return (
              <li key={key} className="build-tile">
                {game && (
                  <div className="build-cover">
                    <img src={game.art} alt="" />
                  </div>
                )}
                <div className="published-body">
                  <h2>{game?.title ?? pack.gameId}</h2>
                  <p>
                    {ui
                      ? "DPS " + (pack.variant === "dark" ? "Dark" : "Color")
                      : pack.className}
                  </p>
                  <PackageInstaller
                    gameId={pack.gameId}
                    kind={ui ? "ui" : "aura"}
                    variant={pack.variant}
                    className={pack.className}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function MyBuildsPage() {
  const ru = useUIStore((s) => s.language === "Русский");
  const access = useUIStore((s) => s.profile.verified && s.profile.subscribed);
  const guest = useUIStore((s) => !s.profile.connected);
  const setPage = useUIStore((s) => s.setActivePage);
  if (access) return <PublishedBuilds />;
  if (!devPageAccess || !guest) return <AccessNotice section="myBuilds" />;

  // Local design preview only. Never mix sample IDs with published packages.
  const examples = sampleBuilds.filter((build) => build.status !== "locked");
  return (
    <div className="storefront">
      <div className="storefront-login sample-notice">
        <span>
          {ru
            ? "Демо-режим. Войдите через Discord, чтобы увидеть сборки по вашим ролям."
            : "Demo mode. Connect Discord to see builds for your roles."}
        </span>
        <button onClick={() => setPage("account")}>
          {ru ? "Аккаунт" : "Account"}
        </button>
      </div>
      <div className="storefront-summary">
        <span>
          {ru ? "Примеры сборок" : "Sample builds"} · {examples.length}
        </span>
        <span>{ru ? "Установка отключена" : "Installation disabled"}</span>
      </div>
      <BuildGrid results={examples} source="myBuilds" />
    </div>
  );
}
