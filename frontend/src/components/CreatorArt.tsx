import { useState } from "react";
import type { CatalogBuild, Creator } from "../data/storefront";
import "./creator-art.css";

export function CreatorAvatar({
  author,
  ru,
  className,
}: {
  author: Creator;
  ru: boolean;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={className + " author-avatar"}
      style={{ backgroundColor: author.tint }}
      title={author.name + " · " + author.avatar.caption[ru ? "ru" : "en"]}
    >
      {author.avatar.src && !failed ? (
        <img src={author.avatar.src} alt="" onError={() => setFailed(true)} />
      ) : (
        author.initials
      )}
    </span>
  );
}

export function CreatorCover({
  build,
  ru,
}: {
  build: CatalogBuild;
  ru: boolean;
}) {
  const { author, cover } = build;
  const [failed, setFailed] = useState(false);
  const image = !failed && cover.src;
  return (
    <span
      className="build-cover creator-cover"
      style={{ backgroundColor: author.tint }}
    >
      {image ? (
        <img src={image} alt={build.name} onError={() => setFailed(true)} />
      ) : (
        <span className="creator-monogram">
          <strong>{author.initials}</strong>
          <small>{author.name}</small>
        </span>
      )}
      {cover.sourceUrl && (
        <span className="creator-test-label">
          {cover.caption[ru ? "ru" : "en"]}
        </span>
      )}
    </span>
  );
}
