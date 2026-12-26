import { games } from "../data/mockData";
import type { CatalogBuild, Creator } from "../data/storefront";
import firwhoLogo from "../assets/catalog/creators/firwho-symbol.png";
import dpsColor from "../assets/catalog/user/ui-dps-color.png";
import dpsDark from "../assets/catalog/user/ui-dps-dark.png";

import worker from "./worker.json";

export const API_BASE_URL = worker.origin;

export type V1Localized = { ru: string; en: string };

export type V1Creator = {
  id: string;
  name: string;
  avatarUrl: string | null;
  description: V1Localized;
  about: V1Localized;
  socials: Partial<Record<keyof Creator["socials"], string | null>>;
  access: V1Localized;
  price: V1Localized | null;
  plan: "free" | "creator" | "pro";
  updatedAt: number;
};

export type V1Version = {
  id: string;
  packId: string;
  version: string;
  gameId: string;
  channel: "stable" | "beta";
  changelog: V1Localized;
  sha256: string;
  size: number;
  parts: { sha256: string; size: number }[];
  instructions: string;
  isLatest: boolean;
  publishedAt: number;
};

export type V1Pack = {
  id: string;
  creatorId: string;
  name: string;
  kind: "ui" | "aura";
  variant: string;
  className: string;
  gameIds: string[];
  roleTags: string[];
  addons: string[];
  excludedAddons: string[];
  resolutions: string[];
  styles: string[];
  profiles: V1Localized | null;
  hasInstaller: boolean | null;
  isFree: boolean;
  coverUrl: string | null;
  description: V1Localized;
  updatedAt: number;
  latestVersion: V1Version | null;
  latestVersions?: Pick<
    V1Version,
    "id" | "packId" | "channel" | "version" | "gameId" | "isLatest"
  >[];
  requiredRoles: { guildId: string; roleName: string; channel: string }[];
};

export type V1CatalogResponse = {
  schema: number;
  configured: boolean;
  creators: V1Creator[];
  packs: V1Pack[];
};

export type V1Membership = {
  creatorId: string;
  creatorName: string;
  guildId: string;
  serverName: string;
  inviteUrl: string | null;
  matchedRoles: { id: string; name: string }[];
  unlockedPackIds: string[];
};

export type V1MembershipsResponse = {
  user: { id: string; username: string; avatar: string | null };
  memberships: V1Membership[];
  unlockedPackIds: string[];
  needsGuildsScope: boolean;
  cached: boolean;
  checkedAt: number;
  session?: string;
};

export type LoadCatalogResult =
  | { live: true; creators: Creator[]; builds: CatalogBuild[] }
  | { live: false; creators: null; builds: null };

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase() || "UI";
}

function isoDate(ms: number): string | undefined {
  if (!ms || !Number.isFinite(ms)) return undefined;
  return new Date(ms).toISOString().slice(0, 10);
}

function deriveMethods(
  socials: V1Creator["socials"],
  isFree: boolean,
): string[] {
  const methods: string[] = [];
  if (isFree) methods.push("free");
  if (socials.patreon) methods.push("Patreon");
  if (socials.boosty) methods.push("Boosty");
  if (socials.twitch) methods.push("Twitch");
  if (!isFree && (socials.patreon || socials.boosty || socials.twitch)) {
    methods.push("subscription");
  }
  return methods;
}

export function mapV1CatalogToStorefront(data: V1CatalogResponse): {
  creators: Creator[];
  builds: CatalogBuild[];
} {
  const packsByCreator = new Map<string, V1Pack[]>();
  for (const pack of data.packs) {
    const list = packsByCreator.get(pack.creatorId) ?? [];
    list.push(pack);
    packsByCreator.set(pack.creatorId, list);
  }

  const creators: Creator[] = data.creators.map((c) => {
    const creatorPacks = packsByCreator.get(c.id) ?? [];
    const hasFree = creatorPacks.some((p) => p.isFree);
    const methods = deriveMethods(c.socials ?? {}, hasFree);
    const links: Creator["links"] = {
      patreon: c.socials?.patreon ?? null,
      boosty: c.socials?.boosty ?? null,
      discord: c.socials?.discord ?? null,
      twitch: c.socials?.twitch ?? null,
    };
    const caption = { ru: c.name, en: c.name };
    const builds: Creator["builds"] = creatorPacks.map((p) => {
      const fallbackCover =
        p.creatorId === "firwho"
          ? p.variant === "color"
            ? dpsColor
            : p.variant === "dark"
              ? dpsDark
              : null
          : null;
      return {
        id: p.id,
        name: p.name,
        kind: p.kind === "aura" ? "aura" : "ui",
        editions: p.gameIds,
        status: p.isFree ? "available" : "locked",
        cover: {
          src: p.coverUrl || fallbackCover,
          sourceUrl: c.socials?.website ?? null,
          caption,
        },
        description: p.description,
        addons: p.addons,
        roles: p.roleTags,
        without: p.excludedAddons,
        designs: p.styles,
        updatedAt: isoDate(p.latestVersion?.publishedAt || p.updatedAt),
        addedAt: isoDate(p.updatedAt),
        profiles: p.profiles,
        resolutions: p.resolutions,
        installer: p.hasInstaller,
        version: p.latestVersion?.version,
        releases: (
          p.latestVersions ?? (p.latestVersion ? [p.latestVersion] : [])
        )
          .filter(
            (v) =>
              v.packId === p.id &&
              v.channel === "stable" &&
              v.isLatest &&
              v.id &&
              v.version &&
              p.gameIds.includes(v.gameId),
          )
          .map(({ id, gameId, version }) => ({ id, gameId, version })),
        style:
          p.variant === "dark"
            ? "Dark"
            : p.variant === "color"
              ? "Color"
              : undefined,
      };
    });

    const fallbackAvatar = c.id === "firwho" ? firwhoLogo : null;
    return {
      id: c.id,
      name: c.name,
      initials: initialsFor(c.name),
      tint: "#2b233d",
      avatar: {
        src: c.avatarUrl || fallbackAvatar,
        sourceUrl: c.socials?.website ?? null,
        caption,
      },
      sourceUrl: c.socials?.website ?? null,
      links,
      socials: { ...c.socials },
      methods,
      access: c.access,
      price: c.price,
      description:
        c.description.ru || c.description.en ? c.description : undefined,
      about: c.about.ru || c.about.en ? c.about : undefined,
      addons: [...new Set(creatorPacks.flatMap((p) => p.addons))],
      builds,
    };
  });

  const builds: CatalogBuild[] = creators.flatMap((author) =>
    author.builds.map((build) => {
      const supported = games.filter((g) => build.editions.includes(g.id));
      return {
        ...build,
        addedAt: build.addedAt ?? "2026-12-22",
        methods: author.methods,
        designs: build.designs ?? [],
        without: build.without ?? [],
        author,
        creator: author.name,
        supported,
        game:
          supported.find((g) =>
            build.releases?.some((r) => r.gameId === g.id),
          ) ?? supported[0],
        sample: false,
      } as CatalogBuild;
    }),
  );

  return { creators, builds };
}

export async function loadV1Catalog(
  fetcher: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<LoadCatalogResult> {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  if (!cleanBase) return { live: false, creators: null, builds: null };
  try {
    const res = await fetcher(`${cleanBase}/v1/catalog`, {
      method: "GET",
      signal: AbortSignal.timeout(15000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return { live: false, creators: null, builds: null };
    const data = (await res.json()) as V1CatalogResponse;
    if (
      !data ||
      data.configured !== true ||
      !Array.isArray(data.creators) ||
      !Array.isArray(data.packs) ||
      data.packs.length === 0
    ) {
      return { live: false, creators: null, builds: null };
    }
    const mapped = mapV1CatalogToStorefront(data);
    return { live: true, ...mapped };
  } catch {
    return { live: false, creators: null, builds: null };
  }
}

export async function fetchV1Memberships(
  sessionToken: string,
  options: { force?: boolean } = {},
  fetcher: typeof fetch = fetch,
  baseUrl: string = API_BASE_URL,
): Promise<V1MembershipsResponse> {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  if (!cleanBase) {
    throw new Error("API base URL is not configured");
  }
  const res = await fetcher(`${cleanBase}/v1/me/memberships`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionToken}`,
    },
    body: JSON.stringify({ force: options.force === true }),
  });
  if (!res.ok) {
    throw new Error(`Memberships request failed with HTTP ${res.status}`);
  }
  return (await res.json()) as V1MembershipsResponse;
}
