import { describe, it, expect, vi } from "vitest";
import {
  loadV1Catalog,
  mapV1CatalogToStorefront,
  fetchV1Memberships,
  type V1CatalogResponse,
} from "./v1Api";

const sampleResponse: V1CatalogResponse = {
  schema: 2,
  configured: true,
  creators: [
    {
      id: "rasl",
      name: "Rasl",
      avatarUrl: "https://cdn.example/rasl.png",
      description: { ru: "Описание", en: "Description" },
      about: { ru: "О себе", en: "About" },
      socials: {
        website: "https://raslpro.ru",
        boosty: "https://boosty.to/rasl",
      },
      access: { ru: "Boosty", en: "Boosty" },
      price: { ru: "300 ₽", en: "300 RUB" },
      plan: "pro",
      updatedAt: Date.UTC(2026, 11, 22),
    },
  ],
  packs: [
    {
      id: "rasl-elvui",
      creatorId: "rasl",
      name: "Rasl UI · ElvUI",
      kind: "ui",
      variant: "dark",
      className: "",
      gameIds: ["midnight"],
      roleTags: ["dps"],
      addons: ["ElvUI"],
      excludedAddons: [],
      resolutions: ["1440p"],
      styles: ["dark"],
      profiles: { ru: "ElvUI", en: "ElvUI" },
      hasInstaller: true,
      isFree: false,
      coverUrl: "https://cdn.example/cover.png",
      description: { ru: "Сборка", en: "Build" },
      updatedAt: Date.UTC(2026, 11, 21),
      latestVersion: {
        id: "v1",
        packId: "rasl-elvui",
        version: "2.1.0",
        gameId: "midnight",
        channel: "stable",
        changelog: { ru: "Фикс", en: "Fix" },
        sha256: "a".repeat(64),
        size: 1234,
        parts: [],
        instructions: "",
        isLatest: true,
        publishedAt: Date.UTC(2026, 11, 22),
      },
      requiredRoles: [{ guildId: "100", roleName: "IMP", channel: "stable" }],
    },
    {
      id: "rasl-free",
      creatorId: "rasl",
      name: "Rasl Free",
      kind: "ui",
      variant: "color",
      className: "",
      gameIds: ["midnight"],
      roleTags: ["healer"],
      addons: [],
      excludedAddons: ["ElvUI"],
      resolutions: ["1080p"],
      styles: ["minimal"],
      profiles: null,
      hasInstaller: false,
      isFree: true,
      coverUrl: null,
      description: { ru: "Бесплатно", en: "Free" },
      updatedAt: Date.UTC(2026, 11, 20),
      latestVersion: null,
      requiredRoles: [],
    },
  ],
};

describe("v1Api", () => {
  it("skips fetch and falls back when baseUrl is empty", async () => {
    const spy = vi.fn();
    const res = await loadV1Catalog(spy as unknown as typeof fetch, "");
    expect(spy).not.toHaveBeenCalled();
    expect(res).toEqual({ live: false, creators: null, builds: null });
  });

  it("falls back gracefully when catalog is unconfigured, empty, or network fails", async () => {
    const unconfigured = vi.fn(async () =>
      Response.json({ schema: 2, configured: false, creators: [], packs: [] }),
    );
    expect(
      await loadV1Catalog(
        unconfigured as unknown as typeof fetch,
        "https://api.example",
      ),
    ).toEqual({ live: false, creators: null, builds: null });

    const emptyPacks = vi.fn(async () =>
      Response.json({ schema: 2, configured: true, creators: [], packs: [] }),
    );
    expect(
      await loadV1Catalog(
        emptyPacks as unknown as typeof fetch,
        "https://api.example",
      ),
    ).toEqual({ live: false, creators: null, builds: null });

    const failing = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(
      await loadV1Catalog(
        failing as unknown as typeof fetch,
        "https://api.example",
      ),
    ).toEqual({ live: false, creators: null, builds: null });
  });

  it("maps a live /v1/catalog payload into storefront creators and builds", async () => {
    const ok = vi.fn(async () => Response.json(sampleResponse));
    const res = await loadV1Catalog(
      ok as unknown as typeof fetch,
      "https://api.example/",
    );
    expect(ok).toHaveBeenCalledWith("https://api.example/v1/catalog", {
      method: "GET",
      signal: expect.any(AbortSignal),
      headers: { Accept: "application/json" },
    });
    expect(res.live).toBe(true);
    if (!res.live) return;

    expect(res.creators).toHaveLength(1);
    expect(res.creators[0].name).toBe("Rasl");
    expect(res.creators[0].socials.website).toBe("https://raslpro.ru");
    expect(res.creators[0].socials.boosty).toBe("https://boosty.to/rasl");

    expect(res.builds).toHaveLength(2);
    const paid = res.builds.find((b) => b.id === "rasl-elvui")!;
    const free = res.builds.find((b) => b.id === "rasl-free")!;
    expect(paid.status).toBe("locked");
    expect(paid.version).toBe("2.1.0");
    expect(paid.releases).toEqual([
      { id: "v1", gameId: "midnight", version: "2.1.0" },
    ]);
    expect(paid.supported.map((g) => g.id)).toEqual(["midnight"]);
    expect(paid.style).toBe("Dark");
    expect(free.status).toBe("available");
    expect(free.style).toBe("Color");

    const direct = mapV1CatalogToStorefront(sampleResponse);
    expect(direct.builds).toHaveLength(2);
  });

  it("maps only matching, published stable releases per edition", () => {
    const data = structuredClone(sampleResponse);
    const pack = data.packs[0],
      first = pack.latestVersion!;
    pack.gameIds = ["wrath-classic", "midnight"];
    pack.latestVersions = [
      first,
      { ...first, id: "wrath", gameId: "wrath-classic" },
      { ...first, id: "beta", channel: "beta" },
      { ...first, isLatest: false },
      { ...first, packId: "other" },
    ];
    expect(
      mapV1CatalogToStorefront(data).builds[0].releases?.map((r) => r.id),
    ).toEqual(["v1", "wrath"]);
  });
  it("falls back to bundled FirwhoUI logo and DPS covers when D1 omits image URLs", () => {
    const payload: V1CatalogResponse = {
      schema: 2,
      configured: true,
      creators: [
        {
          id: "firwho",
          name: "FirwhoUI",
          avatarUrl: null,
          description: { ru: "UI", en: "UI" },
          about: { ru: "", en: "" },
          socials: {},
          access: { ru: "", en: "" },
          price: null,
          plan: "pro",
          updatedAt: Date.UTC(2026, 11, 22),
        },
      ],
      packs: [
        {
          ...sampleResponse.packs[0],
          id: "firwho-dps-color",
          creatorId: "firwho",
          variant: "color",
          coverUrl: null,
        },
        {
          ...sampleResponse.packs[0],
          id: "firwho-dps-dark",
          creatorId: "firwho",
          variant: "dark",
          coverUrl: null,
        },
      ],
    };
    const mapped = mapV1CatalogToStorefront(payload);
    expect(mapped.creators[0].avatar.src).toBeTruthy();
    expect(mapped.builds[0].cover.src).toBeTruthy();
    expect(mapped.builds[1].cover.src).toBeTruthy();
    expect(mapped.builds[0].cover.src).not.toBe(mapped.builds[1].cover.src);
  });

  it("posts to /v1/me/memberships with Bearer token and force flag", async () => {
    const spy = vi.fn(async () =>
      Response.json({
        user: { id: "1", username: "u", avatar: null },
        memberships: [],
        unlockedPackIds: ["rasl-free"],
        needsGuildsScope: false,
        cached: false,
        checkedAt: 123,
      }),
    );
    const data = await fetchV1Memberships(
      "v1.session.token",
      { force: true },
      spy as unknown as typeof fetch,
      "https://api.example/",
    );
    expect(spy).toHaveBeenCalledWith("https://api.example/v1/me/memberships", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer v1.session.token",
      },
      body: JSON.stringify({ force: true }),
    });
    expect(data.unlockedPackIds).toEqual(["rasl-free"]);
  });
});
