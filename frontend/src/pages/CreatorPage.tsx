import BuildGrid from "../components/BuildGrid";
import { CreatorAvatar } from "../components/CreatorArt";
import { ExternalLink } from "../components/ExternalLink";
import { Icon, type IconName } from "../components/Icon";
import {
  creators as fallbackCreators,
  sampleBuilds,
  type Creator,
} from "../data/storefront";
import { selectCreator, useCatalogStore } from "../store/catalogStore";
import { useFavoriteCreators } from "../store/useFavoriteCreators";
import { useUIStore } from "../store/uiStore";
import "./home.css";
import "./creator.css";

const platforms: [keyof Creator["socials"], IconName, string][] = [
  ["website", "Globe2", "Website"],
  ["twitch", "Twitch", "Twitch"],
  ["boosty", "Boosty", "Boosty"],
  ["patreon", "Patreon", "Patreon"],
  ["discord", "Discord", "Discord"],
  ["youtube", "YouTube", "YouTube"],
  ["tiktok", "TikTok", "TikTok"],
  ["instagram", "Instagram", "Instagram"],
  ["x", "TwitterX", "X"],
];

export default function CreatorPage() {
  const id = useCatalogStore((s) => s.creatorId);
  const liveCreators = useCatalogStore((s) => s.liveCreators);
  const creators = liveCreators ?? fallbackCreators;
  const author = creators.find((c) => c.id === id);
  return <CreatorProfile key={id} author={author ?? creators[0]} />;
}

export function CreatorProfile({ author }: { author: Creator }) {
  const ru = useUIStore((s) => s.language === "Русский");
  const setPage = useUIStore((s) => s.setActivePage);
  const liveBuilds = useCatalogStore((s) => s.liveBuilds);
  const lang = ru ? "ru" : "en";
  const builds = (liveBuilds ?? sampleBuilds).filter(
    (b) => b.author.id === author.id,
  );
  const links = platforms.flatMap(([key, icon, label]) => {
    const url = author.socials[key];
    return url?.startsWith("https://")
      ? [
          <ExternalLink key={key} className="creator-link" url={url} ru={ru}>
            <Icon name={icon} size={18} />
            {key === "website" && ru ? "Сайт" : label}
            <Icon name="ArrowUpRight" size={14} />
          </ExternalLink>,
        ]
      : [];
  });
  const profiles = [
    ...new Set(author.builds.map((b) => b.profiles?.[lang]).filter(Boolean)),
  ].join(" · ");
  const resolutions = [
    ...new Set(author.builds.flatMap((b) => b.resolutions)),
  ].join(", ");
  const facts = [
    [ru ? "Профили" : "Profiles", profiles],
    [ru ? "Разрешения" : "Resolutions", resolutions],
    [
      ru ? "Доступ" : "Access",
      [author.access[lang], author.price?.[lang]].filter(Boolean).join(" "),
    ],
  ].filter(([, value]) => value);
  return (
    <article className="storefront creator-page">
      <header className="creator-panel creator-hero">
        <CreatorAvatar author={author} ru={ru} className="creator-emblem" />
        <div className="creator-summary">
          <h1>{author.name}</h1>
          {author.description?.[lang] && <p>{author.description[lang]}</p>}
          {!!links.length && (
            <div className="creator-links">{links.slice(0, 2)}</div>
          )}
        </div>
        <CreatorFavorite author={author} ru={ru} />
      </header>
      {(author.about?.[lang] || links.length > 2) && (
        <div className="creator-panel creator-overview">
          {author.about?.[lang] && (
            <section>
              <div className="creator-section-title">
                <h2>{ru ? "О креаторе" : "About the creator"}</h2>
                <small>{ru ? "Тестовые данные" : "Test data"}</small>
              </div>
              <p>{author.about[lang]}</p>
            </section>
          )}
          {links.length > 2 && (
            <section>
              <h2>{ru ? "Ссылки" : "Links"}</h2>
              <div className="creator-links">{links}</div>
            </section>
          )}
        </div>
      )}
      <section>
        <div className="creator-section-title">
          <h2>
            {ru ? "Сборки" : "Builds"} · {builds.length}
          </h2>
          <button
            className="creator-catalog"
            onClick={() => {
              selectCreator(author.name);
              setPage("home");
            }}
          >
            {ru ? "Все сборки в каталоге" : "All builds in catalog"}
            <Icon name="ArrowUpRight" />
          </button>
        </div>
        {builds.length ? (
          <BuildGrid source="creator" results={builds} />
        ) : (
          <p className="creator-panel">
            {ru
              ? "У креатора пока нет сборок"
              : "No builds from this creator yet"}
          </p>
        )}
      </section>
      {(facts.length > 0 || author.addons.length > 0) && (
        <section className="creator-panel creator-inside">
          <h2>{ru ? "Что внутри" : "What’s inside"}</h2>
          <dl>
            {!!author.addons.length && (
              <div>
                <dt>{ru ? "Аддоны" : "Addons"}</dt>
                <dd className="creator-tags">
                  {author.addons.map((addon) => (
                    <span key={addon}>{addon}</span>
                  ))}
                </dd>
              </div>
            )}
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </article>
  );
}

export function CreatorFavorite({
  author,
  ru,
}: {
  author: Creator;
  ru: boolean;
}) {
  const { favorites, change } = useFavoriteCreators();
  const favorite = favorites.includes(author.name);
  return (
    <button
      className="creator-favorite"
      aria-pressed={favorite}
      onClick={() => change(author.name, !favorite)}
    >
      <Icon name="Star" size={18} />
      {favorite
        ? ru
          ? "Убрать из избранного"
          : "Remove from favorites"
        : ru
          ? "Добавить в избранное"
          : "Add to favorites"}
    </button>
  );
}
